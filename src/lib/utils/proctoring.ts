import type { MultiScreenStatus, ProctoringEvent } from '$lib/schemas/proctoring';

export interface ScreenLike {
	isExtended?: boolean;
	availLeft?: number;
	availTop?: number;
	width?: number;
	height?: number;
	addEventListener?: (type: string, listener: EventListenerOrEventListenerObject) => void;
	removeEventListener?: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

export interface MediaQueryListLike {
	matches: boolean;
	addEventListener?: (type: string, listener: EventListenerOrEventListenerObject) => void;
	removeEventListener?: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

export interface WindowLike {
	screen?: ScreenLike;
	screenX?: number;
	innerWidth?: number;
	innerHeight?: number;
	matchMedia?: (query: string) => MediaQueryListLike;
	addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
	removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

export interface DocumentLike {
	visibilityState: DocumentVisibilityState | string;
	fullscreenElement: Element | null;
	webkitFullscreenElement?: Element | null;
	addEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
	removeEventListener: (type: string, listener: EventListenerOrEventListenerObject) => void;
}

export interface ProctoringMonitorCallbacks {
	onFullscreenChange?: (isFullscreen: boolean) => void;
	onVisibilityChange?: (isVisible: boolean) => void;
	onWindowFocusChange?: (hasFocus: boolean) => void;
	onMultiScreenChange?: (status: MultiScreenStatus) => void;
	onEvent?: (event: ProctoringEvent) => void;
	blurCoalesceMs?: number;
	windowTarget?: WindowLike;
	documentTarget?: DocumentLike;
}

/**
 * Detects whether the device has multiple screens.
 * Uses Chromium's Screen.isExtended when available, then falls back to
 * window/screen offset heuristics for browsers like Safari and Firefox.
 */
export function detectMultiScreenStatus(
	win: Pick<WindowLike, 'screen' | 'screenX'> | undefined = typeof window !== 'undefined'
		? (window as unknown as Pick<WindowLike, 'screen' | 'screenX'>)
		: undefined
): MultiScreenStatus {
	if (!win || !win.screen) {
		return 'unknown';
	}

	const { screen } = win;
	if (typeof screen.isExtended === 'boolean') {
		return screen.isExtended ? 'multi' : 'single';
	}

	const hasSecondaryOffset =
		(typeof screen.availLeft === 'number' && screen.availLeft !== 0) ||
		(typeof screen.availTop === 'number' && screen.availTop !== 0) ||
		(typeof win.screenX === 'number' &&
			(win.screenX < 0 ||
				(typeof screen.width === 'number' && screen.width > 0 && win.screenX >= screen.width)));

	return hasSecondaryOffset ? 'multi' : 'unknown';
}

/**
 * Checks whether DOM fullscreen is currently active on the document.
 */
export function isDocumentFullscreen(
	doc: Pick<DocumentLike, 'fullscreenElement' | 'webkitFullscreenElement'> | undefined = typeof document !==
	'undefined'
		? (document as unknown as Pick<DocumentLike, 'fullscreenElement' | 'webkitFullscreenElement'>)
		: undefined
): boolean {
	if (!doc) return false;
	return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

type FullscreenWindow = Pick<WindowLike, 'screen' | 'innerWidth' | 'innerHeight' | 'matchMedia'>;

const FULLSCREEN_SIZE_TOLERANCE_PX = 2;

/**
 * Checks whether the browser window itself is fullscreen (F11, macOS green button,
 * View > Enter Full Screen). The DOM Fullscreen API does not report this state.
 * Prefers the `display-mode` media query; falls back to comparing viewport and
 * screen size only when the browser does not support `display-mode`.
 */
export function isWindowFullscreen(
	win: FullscreenWindow | undefined = typeof window !== 'undefined'
		? (window as unknown as FullscreenWindow)
		: undefined
): boolean {
	if (!win) return false;

	if (typeof win.matchMedia === 'function') {
		if (win.matchMedia('(display-mode: fullscreen)').matches) return true;
		// display-mode is supported and reports a regular browser window.
		if (win.matchMedia('(display-mode: browser)').matches) return false;
	}

	const { screen, innerWidth, innerHeight } = win;
	if (
		!screen ||
		typeof screen.width !== 'number' ||
		typeof screen.height !== 'number' ||
		typeof innerWidth !== 'number' ||
		typeof innerHeight !== 'number' ||
		screen.width <= 0 ||
		screen.height <= 0
	) {
		return false;
	}

	return (
		innerWidth >= screen.width - FULLSCREEN_SIZE_TOLERANCE_PX &&
		innerHeight >= screen.height - FULLSCREEN_SIZE_TOLERANCE_PX
	);
}

/**
 * True when either DOM fullscreen or browser-window fullscreen is active.
 */
export function isFullscreenActive(
	doc: Pick<DocumentLike, 'fullscreenElement' | 'webkitFullscreenElement'> | undefined = typeof document !==
	'undefined'
		? (document as unknown as Pick<DocumentLike, 'fullscreenElement' | 'webkitFullscreenElement'>)
		: undefined,
	win: FullscreenWindow | undefined = typeof window !== 'undefined'
		? (window as unknown as FullscreenWindow)
		: undefined
): boolean {
	return isDocumentFullscreen(doc) || isWindowFullscreen(win);
}

function nextFrame(): Promise<void> {
	return new Promise((resolve) => {
		if (typeof requestAnimationFrame === 'function') {
			requestAnimationFrame(() => resolve());
		} else {
			setTimeout(resolve, 16);
		}
	});
}

/**
 * Requests DOM fullscreen for a quiz container element from a user gesture.
 */
export async function requestElementFullscreen(element: HTMLElement | null): Promise<boolean> {
	if (!element) return isWindowFullscreen();
	if (isDocumentFullscreen()) return true;

	const target = element as HTMLElement & {
		webkitRequestFullscreen?: () => Promise<void> | void;
	};

	try {
		if (typeof target.requestFullscreen === 'function') {
			await target.requestFullscreen();
		} else if (typeof target.webkitRequestFullscreen === 'function') {
			await target.webkitRequestFullscreen();
		}
	} catch {
		// Request denied: still acceptable if the browser window is already fullscreen.
	}

	if (isFullscreenActive()) return true;
	// Safari can update webkitFullscreenElement a frame after the request settles.
	await nextFrame();
	return isFullscreenActive();
}

/**
 * Exits DOM fullscreen if currently active.
 */
export async function exitDocumentFullscreen(): Promise<void> {
	if (typeof document === 'undefined' || !isDocumentFullscreen()) {
		return;
	}

	const doc = document as Document & {
		webkitExitFullscreen?: () => Promise<void> | void;
	};

	try {
		if (typeof doc.exitFullscreen === 'function') {
			await doc.exitFullscreen();
		} else if (typeof doc.webkitExitFullscreen === 'function') {
			await doc.webkitExitFullscreen();
		}
	} catch {
		// Ignore errors when fullscreen was already exited by the browser.
	}
}

/**
 * Attaches listeners for fullscreen exits, tab switches, window blurs,
 * and display configuration changes. Returns a cleanup function.
 */
export function createProctoringMonitor(callbacks: ProctoringMonitorCallbacks): () => void {
	const win =
		callbacks.windowTarget ??
		(typeof window !== 'undefined' ? (window as unknown as WindowLike) : undefined);
	const doc =
		callbacks.documentTarget ??
		(typeof document !== 'undefined' ? (document as unknown as DocumentLike) : undefined);

	if (!win || !doc) {
		return () => {};
	}

	const blurCoalesceMs = callbacks.blurCoalesceMs ?? 150;
	let pendingBlurTimer: ReturnType<typeof setTimeout> | null = null;
	let lastMultiScreenStatus = detectMultiScreenStatus(win);
	let lastFullscreen = isFullscreenActive(doc, win);
	const displayModeQuery =
		typeof win.matchMedia === 'function' ? win.matchMedia('(display-mode: fullscreen)') : undefined;

	const clearPendingBlur = () => {
		if (pendingBlurTimer !== null) {
			clearTimeout(pendingBlurTimer);
			pendingBlurTimer = null;
		}
	};

	const checkMultiScreen = () => {
		const nextStatus = detectMultiScreenStatus(win);
		if (nextStatus !== lastMultiScreenStatus) {
			lastMultiScreenStatus = nextStatus;
			callbacks.onMultiScreenChange?.(nextStatus);
			if (nextStatus === 'multi') {
				callbacks.onEvent?.({
					type: 'multi_screen_detected',
					timestamp: Date.now(),
					detail: 'Multiple screens detected while quiz was active'
				});
			}
		}
	};

	const handleFullscreenChange = () => {
		const active = isFullscreenActive(doc, win);
		if (active === lastFullscreen) return;
		lastFullscreen = active;
		callbacks.onFullscreenChange?.(active);
		if (!active) {
			callbacks.onEvent?.({
				type: 'fullscreen_exit',
				timestamp: Date.now(),
				detail: 'Exited fullscreen mode'
			});
		}
	};

	const handleVisibilityChange = () => {
		const visible = doc.visibilityState !== 'hidden';
		callbacks.onVisibilityChange?.(visible);
		if (!visible) {
			// A tab switch fires blur right before visibilitychange(hidden); keep only tab_switch.
			clearPendingBlur();
			callbacks.onEvent?.({
				type: 'tab_switch',
				timestamp: Date.now(),
				detail: 'Browser tab hidden or switched'
			});
		} else {
			checkMultiScreen();
		}
	};

	const handleWindowBlur = () => {
		callbacks.onWindowFocusChange?.(false);
		clearPendingBlur();
		pendingBlurTimer = setTimeout(() => {
			pendingBlurTimer = null;
			if (doc.visibilityState !== 'hidden') {
				callbacks.onEvent?.({
					type: 'window_blur',
					timestamp: Date.now(),
					detail: 'Window lost focus while tab remained visible'
				});
			}
		}, blurCoalesceMs);
	};

	const handleWindowFocus = () => {
		clearPendingBlur();
		callbacks.onWindowFocusChange?.(true);
		checkMultiScreen();
	};

	// Browser-window fullscreen (F11 / macOS) exits only fire resize, not fullscreenchange.
	const handleResize = () => {
		checkMultiScreen();
		handleFullscreenChange();
	};

	doc.addEventListener('fullscreenchange', handleFullscreenChange);
	doc.addEventListener('webkitfullscreenchange', handleFullscreenChange);
	doc.addEventListener('visibilitychange', handleVisibilityChange);
	win.addEventListener('blur', handleWindowBlur);
	win.addEventListener('focus', handleWindowFocus);
	win.addEventListener('resize', handleResize);
	win.screen?.addEventListener?.('change', checkMultiScreen);
	displayModeQuery?.addEventListener?.('change', handleFullscreenChange);

	return () => {
		clearPendingBlur();
		doc.removeEventListener('fullscreenchange', handleFullscreenChange);
		doc.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
		doc.removeEventListener('visibilitychange', handleVisibilityChange);
		win.removeEventListener('blur', handleWindowBlur);
		win.removeEventListener('focus', handleWindowFocus);
		win.removeEventListener('resize', handleResize);
		win.screen?.removeEventListener?.('change', checkMultiScreen);
		displayModeQuery?.removeEventListener?.('change', handleFullscreenChange);
	};
}
