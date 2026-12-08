import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDatabase } from './db';
import {
	deleteQuiz,
	getPublicQuizById,
	gradeQuizSubmission,
	importQuiz,
	listQuizzes
} from './quizService';

describe('quizService (SQLite + Drizzle)', () => {
	let db: AppDatabase;

	beforeEach(() => {
		db = createDb(':memory:');
		migrate(db, { migrationsFolder: './drizzle' });
	});

	const samplePayload = {
		title: 'SvelteKit Basics',
		description: 'Testing DB persistence and grading',
		questions: [
			{
				type: 'multiple_select' as const,
				prompt: 'Select server-only SvelteKit files:',
				options: ['+page.server.ts', '+page.svelte', 'src/lib/server/db.ts'],
				correctAnswers: ['+page.server.ts', 'src/lib/server/db.ts'],
				explanation: 'Server files stay out of client bundles.'
			},
			{
				type: 'code_gap' as const,
				prompt: 'Complete the Drizzle insert:',
				codeTemplate: 'db.{{gap_1}}(quizzes).{{gap_2}}({ title }).run();',
				answers: ['insert', 'values'],
				explanation: 'Use .insert(table).values(...).'
			}
		]
	};

	it('imports a validated quiz and omits answers from public quiz view', () => {
		const { id } = importQuiz(samplePayload, db);
		const summaries = listQuizzes(db);
		expect(summaries).toHaveLength(1);
		expect(summaries[0].title).toBe('SvelteKit Basics');
		expect(summaries[0].questionCount).toBe(2);

		const detail = getPublicQuizById(id, db);
		expect(detail).not.toBeNull();
		expect(detail!.questions).toHaveLength(2);
		expect('correctAnswers' in detail!.questions[0]).toBe(false);
		expect('answers' in detail!.questions[1]).toBe(false);
		expect(detail!.questions[1].type).toBe('code_gap');
		if (detail!.questions[1].type === 'code_gap') {
			expect(detail!.questions[1].gapCount).toBe(2);
		}
	});

	it('rejects invalid payloads before inserting anything', () => {
		expect(() =>
			importQuiz(
				{
					title: 'Broken',
					questions: [
						{
							type: 'code_gap',
							codeTemplate: 'no gaps here',
							answers: ['x']
						}
					]
				},
				db
			)
		).toThrow();

		expect(listQuizzes(db)).toHaveLength(0);
	});

	it('grades submissions accurately and records attempt history', () => {
		const { id } = importQuiz(samplePayload, db);
		const detail = getPublicQuizById(id, db)!;
		const msId = detail.questions[0].id;
		const cgId = detail.questions[1].id;

		const grade = gradeQuizSubmission(
			id,
			{
				multipleSelect: {
					[msId]: ['src/lib/server/db.ts', '+page.server.ts']
				},
				codeGap: {
					[cgId]: ['  insert ', 'values']
				}
			},
			db
		);

		expect(grade).not.toBeNull();
		expect(grade!.score).toBe(2);
		expect(grade!.totalQuestions).toBe(2);
		expect(grade!.results.every((r) => r.isCorrect)).toBe(true);

		const updatedSummaries = listQuizzes(db);
		expect(updatedSummaries[0].attemptCount).toBe(1);
		expect(updatedSummaries[0].latestScore).toBe(2);

		expect(deleteQuiz(id, db)).toBe(true);
		expect(listQuizzes(db)).toHaveLength(0);
	});

	it('persists proctoring telemetry with graded attempts and exposes counts in recentAttempts', () => {
		const { id } = importQuiz(samplePayload, db);
		const detail = getPublicQuizById(id, db)!;
		const msId = detail.questions[0].id;

		const grade = gradeQuizSubmission(
			id,
			{
				multipleSelect: {
					[msId]: ['+page.server.ts', 'src/lib/server/db.ts']
				}
			},
			db,
			{
				initialMultiScreenStatus: 'single',
				latestMultiScreenStatus: 'single',
				tabSwitchCount: 2,
				windowBlurCount: 1,
				fullscreenExitCount: 1,
				events: [
					{ type: 'tab_switch', timestamp: 1700000001000 },
					{ type: 'window_blur', timestamp: 1700000002000 },
					{ type: 'fullscreen_exit', timestamp: 1700000003000 },
					{ type: 'tab_switch', timestamp: 1700000004000 }
				]
			}
		);

		expect(grade).not.toBeNull();
		expect(grade!.proctoringSummary).toMatchObject({
			multiScreenStatus: 'single',
			tabSwitchCount: 2,
			windowBlurCount: 1,
			fullscreenExitCount: 1
		});
		expect(grade!.proctoringSummary.events).toHaveLength(4);

		const refreshed = getPublicQuizById(id, db)!;
		expect(refreshed.recentAttempts[0]).toMatchObject({
			multiScreenStatus: 'single',
			tabSwitchCount: 2,
			windowBlurCount: 1,
			fullscreenExitCount: 1
		});
	});

	it('persists terminationReason for attempts auto-submitted on tab switch', () => {
		const { id } = importQuiz(samplePayload, db);

		const grade = gradeQuizSubmission(id, {}, db, {
			initialMultiScreenStatus: 'single',
			latestMultiScreenStatus: 'single',
			tabSwitchCount: 1,
			windowBlurCount: 0,
			fullscreenExitCount: 0,
			events: [{ type: 'tab_switch', timestamp: 1700000001000 }],
			terminationReason: 'tab_switch'
		});

		expect(grade!.proctoringSummary.terminationReason).toBe('tab_switch');
		expect(getPublicQuizById(id, db)!.recentAttempts[0].terminationReason).toBe('tab_switch');

		const normal = gradeQuizSubmission(id, {}, db);
		expect(normal!.proctoringSummary.terminationReason).toBeNull();
	});
});
