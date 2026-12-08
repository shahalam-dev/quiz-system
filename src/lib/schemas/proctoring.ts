import { z } from 'zod';

export const MultiScreenStatusSchema = z.enum(['single', 'multi', 'unknown']);

export const ProctoringEventTypeSchema = z.enum([
	'tab_switch',
	'window_blur',
	'fullscreen_exit',
	'multi_screen_detected'
]);

export const TerminationReasonSchema = z.enum(['tab_switch']);

export const ProctoringEventSchema = z.object({
	type: ProctoringEventTypeSchema,
	timestamp: z.number().int().nonnegative(),
	detail: z.string().trim().max(240).optional()
});

export const ProctoringTelemetrySchema = z.object({
	initialMultiScreenStatus: MultiScreenStatusSchema,
	latestMultiScreenStatus: MultiScreenStatusSchema,
	tabSwitchCount: z.number().int().min(0),
	windowBlurCount: z.number().int().min(0),
	fullscreenExitCount: z.number().int().min(0),
	events: z.array(ProctoringEventSchema).max(500),
	terminationReason: TerminationReasonSchema.nullable().optional()
});

export type MultiScreenStatus = z.infer<typeof MultiScreenStatusSchema>;
export type ProctoringEventType = z.infer<typeof ProctoringEventTypeSchema>;
export type TerminationReason = z.infer<typeof TerminationReasonSchema>;
export type ProctoringEvent = z.infer<typeof ProctoringEventSchema>;
export type ProctoringTelemetry = z.infer<typeof ProctoringTelemetrySchema>;
