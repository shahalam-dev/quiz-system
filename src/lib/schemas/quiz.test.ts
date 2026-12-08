import { describe, expect, it } from 'vitest';
import { QuizImportSchema } from './quiz';

describe('QuizImportSchema', () => {
	it('accepts valid multiple_select and code_gap questions', () => {
		const parsed = QuizImportSchema.parse({
			title: 'Core TypeScript Quiz',
			description: 'Mixed question types',
			questions: [
				{
					type: 'multiple_select',
					prompt: 'Which types are primitive in TypeScript?',
					options: ['string', 'number', 'Array', 'boolean'],
					correctAnswers: ['string', 'number', 'boolean'],
					explanation: 'Array is an object/generic type, not a primitive.'
				},
				{
					type: 'code_gap',
					prompt: 'Complete the interface.',
					codeTemplate: 'interface User { {{gap_1}}: {{gap_2}}; }',
					answers: ['id', 'number'],
					explanation: 'Defines numeric id field.'
				}
			]
		});

		expect(parsed.questions).toHaveLength(2);
	});

	it('rejects multiple_select when correctAnswers includes a value not in options', () => {
		const result = QuizImportSchema.safeParse({
			title: 'Bad Options Quiz',
			questions: [
				{
					type: 'multiple_select',
					prompt: 'Pick one',
					options: ['A', 'B'],
					correctAnswers: ['C']
				}
			]
		});

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues.some((i) => i.message.includes('must match one of the options'))).toBe(
				true
			);
		}
	});

	it('rejects code_gap when answers count does not match gap placeholders', () => {
		const result = QuizImportSchema.safeParse({
			title: 'Bad Code Gap Quiz',
			questions: [
				{
					type: 'code_gap',
					codeTemplate: 'const x = {{gap_1}};',
					answers: ['1', '2']
				}
			]
		});

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues.some((i) => i.message.includes('{{gap_2}}'))).toBe(true);
		}
	});

	it('rejects unknown question types', () => {
		const result = QuizImportSchema.safeParse({
			title: 'Invalid Type Quiz',
			questions: [
				{
					type: 'essay',
					prompt: 'Write something'
				}
			]
		});

		expect(result.success).toBe(false);
	});
});
