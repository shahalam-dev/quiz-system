import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { ProctoringEvent } from '$lib/schemas/proctoring';
import type { QuestionPayload } from '$lib/schemas/quiz';

export const quizzes = sqliteTable('quizzes', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	title: text('title').notNull(),
	description: text('description'),
	createdAt: integer('created_at', { mode: 'timestamp_ms' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const questions = sqliteTable('questions', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	quizId: integer('quiz_id')
		.notNull()
		.references(() => quizzes.id, { onDelete: 'cascade' }),
	orderIndex: integer('order_index').notNull(),
	type: text('type', { enum: ['multiple_select', 'code_gap'] }).notNull(),
	payload: text('payload', { mode: 'json' }).$type<QuestionPayload>().notNull()
});

export const attempts = sqliteTable('attempts', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	quizId: integer('quiz_id')
		.notNull()
		.references(() => quizzes.id, { onDelete: 'cascade' }),
	score: integer('score').notNull(),
	totalQuestions: integer('total_questions').notNull(),
	multiScreenStatus: text('multi_screen_status', {
		enum: ['single', 'multi', 'unknown']
	})
		.notNull()
		.default('unknown'),
	fullscreenExitCount: integer('fullscreen_exit_count').notNull().default(0),
	tabSwitchCount: integer('tab_switch_count').notNull().default(0),
	windowBlurCount: integer('window_blur_count').notNull().default(0),
	proctoringEvents: text('proctoring_events', { mode: 'json' }).$type<ProctoringEvent[]>(),
	terminationReason: text('termination_reason', { enum: ['tab_switch'] }),
	submittedAt: integer('submitted_at', { mode: 'timestamp_ms' })
		.notNull()
		.$defaultFn(() => new Date())
});

export const profiles = sqliteTable('profiles', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	displayName: text('display_name').notNull(),
	role: text('role'),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
		.notNull()
		.$defaultFn(() => new Date())
});

export type QuizRow = typeof quizzes.$inferSelect;
export type QuestionRow = typeof questions.$inferSelect;
export type AttemptRow = typeof attempts.$inferSelect;
export type ProfileRow = typeof profiles.$inferSelect;
