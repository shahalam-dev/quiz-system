import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProctoringEvent } from '$lib/schemas/proctoring';
import {
	createProctoringMonitor,
	detectMultiScreenStatus,
	isDocumentFullscreen,
	isFullscreenActive,
	isWindowFullscreen,
	type DocumentLike,
	type MediaQueryListLike,
	type ScreenLike,
	type WindowLike
} from './proctoring';

class FakeEventTarget {
	private listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();

	addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
		const set = this.listeners.get(type) ?? new Set();
		set.add(listener);
		this.listeners.set(type, set);
	}

	removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
		this.listeners.get(type)?.delete(listener);
	}

	dispatch(type: string): void {
		const event = { type } as Event;
		for (const listener of this.listeners.get(type) ?? []) {
			if (typeof listener === 'function') {
				listener(event);
			} else {
				listener.handleEvent(event);
			}
		}
	}
}

function createMockEnv(initialScreen: ScreenLike = { isExtended: false }) {
	const winTarget = new FakeEventTarget();
	const docTarget = new FakeEventTarget();
	const screenTarget = new FakeEventTarget();

	const screen: ScreenLike = {
		...initialScreen,
		addEventListener: (t, l) => screenTarget.addEventListener(t, l),
		removeEventListener: (t, l) => screenTarget.removeEventListener(t, l)
	};

	const win: WindowLike & { dispatch: (type: string) => void; screen: ScreenLike } = {
		screen,
		screenX: 0,
		addEventListener: (t, l) => winTarget.addEventListener(t, l),
		removeEventListener: (t, l) => winTarget.removeEventListener(t, l),
		dispatch: (t) => winTarget.dispatch(t)
	};

	const doc: DocumentLike & { dispatch: (type: string) => void } = {
		visibilityState: 'visible',
		fullscreenElement: {} as Element,
		addEventListener: (t, l) => docTarget.addEventListener(t, l),
		removeEventListener: (t, l) => docTarget.removeEventListener(t, l),
		dispatch: (t) => docTarget.dispatch(t)
	};

	return { win, doc, screenTarget };
}

describe('detectMultiScreenStatus', () => {
	it('returns multi or single based on screen.isExtended', () => {
		expect(detectMultiScreenStatus({ screen: { isExtended: true } })).toBe('multi');
		expect(detectMultiScreenStatus({ screen: { isExtended: false } })).toBe('single');
	});

	it('falls back to secondary-screen offset heuristics when isExtended is undefined', () => {
		expect(
			detectMultiScreenStatus({
				screen: { availLeft: 1920, availTop: 0, width: 1920 },
				screenX: 2000
			})
		).toBe('multi');
		expect(
			detectMultiScreenStatus({
				screen: { availLeft: 0, availTop: 0, width: 1440 },
				screenX: -500
			})
		).toBe('multi');
		expect(
			detectMultiScreenStatus({
				screen: { availLeft: 0, availTop: 0, width: 1440 },
				screenX: 100
			})
		).toBe('unknown');
	});
});

describe('isDocumentFullscreen', () => {
	it('checks standard and webkit fullscreen properties', () => {
		expect(isDocumentFullscreen({ fullscreenElement: {} as Element })).toBe(true);
		expect(
			isDocumentFullscreen({ fullscreenElement: null, webkitFullscreenElement: {} as Element })
		).toBe(true);
		expect(isDocumentFullscreen({ fullscreenElement: null })).toBe(false);
	});
});

function mediaMatcher(matching: string[]): (query: string) => MediaQueryListLike {
	return (query) => ({ matches: matching.includes(query) });
}

describe('isWindowFullscreen', () => {
	it('detects browser fullscreen via display-mode media query', () => {
		expect(isWindowFullscreen({ matchMedia: mediaMatcher(['(display-mode: fullscreen)']) })).toBe(
			true
		);
	});

	it('trusts display-mode: browser over size heuristics', () => {
		expect(
			isWindowFullscreen({
				matchMedia: mediaMatcher(['(display-mode: browser)']),
				screen: { width: 1280, height: 720 },
				innerWidth: 1280,
				innerHeight: 720
			})
		).toBe(false);
	});

	it('falls back to viewport-vs-screen size when display-mode is unsupported', () => {
		expect(
			isWindowFullscreen({
				matchMedia: mediaMatcher([]),
				screen: { width: 1440, height: 900 },
				innerWidth: 1440,
				innerHeight: 899
			})
		).toBe(true);
		expect(
			isWindowFullscreen({
				screen: { width: 1440, height: 900 },
				innerWidth: 1440,
				innerHeight: 780
			})
		).toBe(false);
		expect(isWindowFullscreen({})).toBe(false);
	});

	it('isFullscreenActive combines DOM and window fullscreen', () => {
		const fsWin = { matchMedia: mediaMatcher(['(display-mode: fullscreen)']) };
		expect(isFullscreenActive({ fullscreenElement: null }, fsWin)).toBe(true);
		expect(isFullscreenActive({ fullscreenElement: {} as Element }, {})).toBe(true);
		expect(isFullscreenActive({ fullscreenElement: null }, {})).toBe(false);
	});
});

describe('createProctoringMonitor', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('coalesces window blur followed by visibilitychange(hidden) into one tab_switch event', () => {
		vi.useFakeTimers();
		const { win, doc } = createMockEnv();
		const events: ProctoringEvent[] = [];

		const stop = createProctoringMonitor({
			windowTarget: win,
			documentTarget: doc,
			blurCoalesceMs: 150,
			onEvent: (event) => events.push(event)
		});

		win.dispatch('blur');
		doc.visibilityState = 'hidden';
		doc.dispatch('visibilitychange');
		vi.advanceTimersByTime(200);

		expect(events).toHaveLength(1);
		expect(events[0].type).toBe('tab_switch');

		stop();
	});

	it('records window_blur when window loses focus while tab remains visible', () => {
		vi.useFakeTimers();
		const { win, doc } = createMockEnv();
		const events: ProctoringEvent[] = [];

		const stop = createProctoringMonitor({
			windowTarget: win,
			documentTarget: doc,
			blurCoalesceMs: 150,
			onEvent: (event) => events.push(event)
		});

		win.dispatch('blur');
		vi.advanceTimersByTime(200);

		expect(events).toHaveLength(1);
		expect(events[0].type).toBe('window_blur');

		stop();
	});

	it('records fullscreen_exit and multi_screen_detected transitions', () => {
		const { win, doc, screenTarget } = createMockEnv({ isExtended: false });
		const events: ProctoringEvent[] = [];
		const fullscreenStates: boolean[] = [];
		const screenStatuses: string[] = [];

		const stop = createProctoringMonitor({
			windowTarget: win,
			documentTarget: doc,
			onFullscreenChange: (fs) => fullscreenStates.push(fs),
			onMultiScreenChange: (status) => screenStatuses.push(status),
			onEvent: (event) => events.push(event)
		});

		doc.fullscreenElement = null;
		doc.dispatch('fullscreenchange');

		win.screen.isExtended = true;
		screenTarget.dispatch('change');
		// Second resize while still multi should not emit a duplicate event
		win.dispatch('resize');

		expect(fullscreenStates).toEqual([false]);
		expect(screenStatuses).toEqual(['multi']);
		expect(events.map((e) => e.type)).toEqual(['fullscreen_exit', 'multi_screen_detected']);

		stop();
	});

	it('emits fullscreen_exit once when browser-window fullscreen ends via resize', () => {
		const { win, doc } = createMockEnv({ isExtended: false, width: 1440, height: 900 });
		doc.fullscreenElement = null;
		win.innerWidth = 1440;
		win.innerHeight = 900;
		const events: ProctoringEvent[] = [];
		const fullscreenStates: boolean[] = [];

		const stop = createProctoringMonitor({
			windowTarget: win,
			documentTarget: doc,
			onFullscreenChange: (fs) => fullscreenStates.push(fs),
			onEvent: (event) => events.push(event)
		});

		win.innerHeight = 780;
		win.dispatch('resize');
		win.dispatch('resize');
		doc.dispatch('fullscreenchange');

		expect(fullscreenStates).toEqual([false]);
		expect(events.map((e) => e.type)).toEqual(['fullscreen_exit']);

		stop();
	});
});
