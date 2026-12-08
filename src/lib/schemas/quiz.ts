import { z } from 'zod';
import { validateCodeTemplateGaps } from '$lib/utils/gapParser';

const MultipleSelectBaseSchema = z.object({
	type: z.literal('multiple_select'),
	prompt: z.string().trim().min(1, 'Prompt is required'),
	options: z
		.array(z.string().trim().min(1, 'Option cannot be empty'))
		.min(2, 'At least two options are required'),
	correctAnswers: z
		.array(z.string().trim().min(1, 'Answer cannot be empty'))
		.min(1, 'At least one correct answer is required'),
	explanation: z.string().trim().min(1).optional()
});

const CodeGapBaseSchema = z.object({
	type: z.literal('code_gap'),
	prompt: z.string().trim().min(1).optional(),
	codeTemplate: z.string().min(1, 'codeTemplate is required'),
	answers: z
		.array(z.string().trim().min(1, 'Gap answer cannot be empty'))
		.min(1, 'At least one gap answer is required'),
	explanation: z.string().trim().min(1).optional()
});

type MultipleSelectBase = z.infer<typeof MultipleSelectBaseSchema>;
type CodeGapBase = z.infer<typeof CodeGapBaseSchema>;

function validateMultipleSelect(data: MultipleSelectBase, ctx: z.RefinementCtx): void {
	const optionSet = new Set(data.options);
	if (optionSet.size !== data.options.length) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ['options'],
			message: 'Options must be unique'
		});
	}

	const seenAnswers = new Set<string>();
	data.correctAnswers.forEach((answer, index) => {
		if (!optionSet.has(answer)) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				path: ['correctAnswers', index],
				message: `Correct answer "${answer}" must match one of the options`
			});
		}
		if (seenAnswers.has(answer)) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				path: ['correctAnswers', index],
				message: `Duplicate correct answer "${answer}"`
			});
		}
		seenAnswers.add(answer);
	});
}

function validateCodeGap(data: CodeGapBase, ctx: z.RefinementCtx): void {
	const errors = validateCodeTemplateGaps(data.codeTemplate, data.answers.length);
	for (const message of errors) {
		ctx.addIssue({
			code: z.ZodIssueCode.custom,
			path: ['codeTemplate'],
			message
		});
	}
}

export const MultipleSelectQuestionSchema = MultipleSelectBaseSchema.superRefine(
	validateMultipleSelect
);

export const CodeGapQuestionSchema = CodeGapBaseSchema.superRefine(validateCodeGap);

export const QuestionSchema = z
	.discriminatedUnion('type', [MultipleSelectBaseSchema, CodeGapBaseSchema])
	.superRefine((data, ctx) => {
		if (data.type === 'multiple_select') {
			validateMultipleSelect(data, ctx);
		} else {
			validateCodeGap(data, ctx);
		}
	});

export const QuizImportSchema = z.object({
	title: z.string().trim().min(1, 'Quiz title is required'),
	description: z.string().trim().min(1).optional(),
	questions: z.array(QuestionSchema).min(1, 'Quiz must contain at least one question')
});

export type MultipleSelectQuestion = z.infer<typeof MultipleSelectQuestionSchema>;
export type CodeGapQuestion = z.infer<typeof CodeGapQuestionSchema>;
export type QuestionPayload = z.infer<typeof QuestionSchema>;
export type QuizImportPayload = z.infer<typeof QuizImportSchema>;
