import { describe, expect, it } from 'vitest';
import { ProctoringTelemetrySchema } from './proctoring';

describe('ProctoringTelemetrySchema', () => {
	it('accepts valid proctoring telemetry payloads', () => {
		const parsed = ProctoringTelemetrySchema.parse({
			initialMultiScreenStatus: 'single',
			latestMultiScreenStatus: 'single',
			tabSwitchCount: 1,
			windowBlurCount: 2,
			fullscreenExitCount: 1,
			events: [
				{
					type: 'tab_switch',
					timestamp: 1700000000000,
					detail: 'Document visibility changed to hidden'
				},
				{
					type: 'fullscreen_exit',
					timestamp: 1700000005000
				}
			]
		});

		expect(parsed.tabSwitchCount).toBe(1);
		expect(parsed.events).toHaveLength(2);
	});

	it('accepts unknown multi-screen status for unsupported browsers', () => {
		const parsed = ProctoringTelemetrySchema.parse({
			initialMultiScreenStatus: 'unknown',
			latestMultiScreenStatus: 'unknown',
			tabSwitchCount: 0,
			windowBlurCount: 0,
			fullscreenExitCount: 0,
			events: []
		});

		expect(parsed.initialMultiScreenStatus).toBe('unknown');
	});

	it('rejects negative counts and unknown event types', () => {
		const negativeResult = ProctoringTelemetrySchema.safeParse({
			initialMultiScreenStatus: 'single',
			latestMultiScreenStatus: 'single',
			tabSwitchCount: -1,
			windowBlurCount: 0,
			fullscreenExitCount: 0,
			events: []
		});
		expect(negativeResult.success).toBe(false);

		const badEventResult = ProctoringTelemetrySchema.safeParse({
			initialMultiScreenStatus: 'single',
			latestMultiScreenStatus: 'single',
			tabSwitchCount: 0,
			windowBlurCount: 0,
			fullscreenExitCount: 0,
			events: [{ type: 'unknown_event', timestamp: 1000 }]
		});
		expect(badEventResult.success).toBe(false);
	});

	it('rejects event logs exceeding 500 items', () => {
		const events = Array.from({ length: 501 }, (_, idx) => ({
			type: 'window_blur' as const,
			timestamp: 1700000000000 + idx
		}));

		const result = ProctoringTelemetrySchema.safeParse({
			initialMultiScreenStatus: 'single',
			latestMultiScreenStatus: 'single',
			tabSwitchCount: 0,
			windowBlurCount: 501,
			fullscreenExitCount: 0,
			events
		});

		expect(result.success).toBe(false);
	});

	it('accepts tab_switch, null, or absent terminationReason and rejects others', () => {
		const base = {
			initialMultiScreenStatus: 'single',
			latestMultiScreenStatus: 'single',
			tabSwitchCount: 1,
			windowBlurCount: 0,
			fullscreenExitCount: 0,
			events: []
		};

		expect(ProctoringTelemetrySchema.parse({ ...base, terminationReason: 'tab_switch' }).terminationReason).toBe('tab_switch');
		expect(ProctoringTelemetrySchema.parse({ ...base, terminationReason: null }).terminationReason).toBeNull();
		expect(ProctoringTelemetrySchema.parse(base).terminationReason).toBeUndefined();
		expect(ProctoringTelemetrySchema.safeParse({ ...base, terminationReason: 'cheating' }).success).toBe(false);
	});
});
