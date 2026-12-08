import { asc, desc, eq } from 'drizzle-orm';
import {
	ProctoringTelemetrySchema,
	type MultiScreenStatus,
	type ProctoringEvent,
	type TerminationReason
} from '$lib/schemas/proctoring';
import { QuizImportSchema, type QuestionPayload } from '$lib/schemas/quiz';
import { parseCodeTemplate, type CodeTemplateSegment } from '$lib/utils/gapParser';
import { getDb, type AppDatabase } from './db';
import { attempts, questions, quizzes } from './db/schema';

export interface QuizSummary {
	id: number;
	title: string;
	description: string | null;
	createdAt: Date;
	questionCount: number;
	attemptCount: number;
	latestScore: number | null;
}

export type PublicQuestion =
	| {
			id: number;
			orderIndex: number;
			type: 'multiple_select';
			prompt: string;
			options: string[];
	  }
	| {
			id: number;
			orderIndex: number;
			type: 'code_gap';
			prompt?: string;
			segments: CodeTemplateSegment[];
			gapCount: number;
	  };

export interface ProctoringSummary {
	multiScreenStatus: MultiScreenStatus;
	fullscreenExitCount: number;
	tabSwitchCount: number;
	windowBlurCount: number;
	events: ProctoringEvent[];
	terminationReason: TerminationReason | null;
}

export interface PublicQuizDetail {
	id: number;
	title: string;
	description: string | null;
	createdAt: Date;
	questions: PublicQuestion[];
	recentAttempts: Array<{
		id: number;
		score: number;
		totalQuestions: number;
		multiScreenStatus: MultiScreenStatus;
		fullscreenExitCount: number;
		tabSwitchCount: number;
		windowBlurCount: number;
		terminationReason: TerminationReason | null;
		submittedAt: Date;
	}>;
}

export interface SubmittedAnswerMap {
	multipleSelect?: Record<number, string[]>;
	codeGap?: Record<number, string[]>;
}

export interface GradedQuestionResult {
	questionId: number;
	type: QuestionPayload['type'];
	isCorrect: boolean;
	explanation?: string;
	submittedMultipleSelect?: string[];
	correctMultipleSelect?: string[];
	submittedCodeGaps?: string[];
	correctCodeGaps?: string[];
}

export interface QuizGradeResult {
	attemptId: number;
	score: number;
	totalQuestions: number;
	results: GradedQuestionResult[];
	proctoringSummary: ProctoringSummary;
}

/**
 * Validates raw incoming quiz JSON against QuizImportSchema and persists it via Drizzle.
 */
export function importQuiz(rawPayload: unknown, db: AppDatabase = getDb()): { id: number } {
	const parsed = QuizImportSchema.parse(rawPayload);

	return db.transaction((tx) => {
		const insertedQuiz = tx
			.insert(quizzes)
			.values({
				title: parsed.title,
				description: parsed.description ?? null
			})
			.returning({ id: quizzes.id })
			.get();

		tx.insert(questions)
			.values(
				parsed.questions.map((question, index) => ({
					quizId: insertedQuiz.id,
					orderIndex: index,
					type: question.type,
					payload: question
				}))
			)
			.run();

		return { id: insertedQuiz.id };
	});
}

export function listQuizzes(db: AppDatabase = getDb()): QuizSummary[] {
	const quizRows = db.select().from(quizzes).orderBy(desc(quizzes.createdAt)).all();
	const questionRows = db
		.select({ id: questions.id, quizId: questions.quizId })
		.from(questions)
		.all();
	const attemptRows = db
		.select({
			quizId: attempts.quizId,
			score: attempts.score,
			totalQuestions: attempts.totalQuestions,
			submittedAt: attempts.submittedAt
		})
		.from(attempts)
		.orderBy(desc(attempts.submittedAt))
		.all();

	const questionCounts = new Map<number, number>();
	for (const q of questionRows) {
		questionCounts.set(q.quizId, (questionCounts.get(q.quizId) ?? 0) + 1);
	}

	const attemptCounts = new Map<number, number>();
	const latestScores = new Map<number, number>();
	for (const attempt of attemptRows) {
		attemptCounts.set(attempt.quizId, (attemptCounts.get(attempt.quizId) ?? 0) + 1);
		if (!latestScores.has(attempt.quizId)) {
			latestScores.set(attempt.quizId, attempt.score);
		}
	}

	return quizRows.map((quiz) => ({
		id: quiz.id,
		title: quiz.title,
		description: quiz.description,
		createdAt: quiz.createdAt,
		questionCount: questionCounts.get(quiz.id) ?? 0,
		attemptCount: attemptCounts.get(quiz.id) ?? 0,
		latestScore: latestScores.get(quiz.id) ?? null
	}));
}

export function getPublicQuizById(
	quizId: number,
	db: AppDatabase = getDb()
): PublicQuizDetail | null {
	const quiz = db.select().from(quizzes).where(eq(quizzes.id, quizId)).get();
	if (!quiz) return null;

	const questionRows = db
		.select()
		.from(questions)
		.where(eq(questions.quizId, quizId))
		.orderBy(asc(questions.orderIndex))
		.all();

	const recentAttempts = db
		.select({
			id: attempts.id,
			score: attempts.score,
			totalQuestions: attempts.totalQuestions,
			multiScreenStatus: attempts.multiScreenStatus,
			fullscreenExitCount: attempts.fullscreenExitCount,
			tabSwitchCount: attempts.tabSwitchCount,
			windowBlurCount: attempts.windowBlurCount,
			terminationReason: attempts.terminationReason,
			submittedAt: attempts.submittedAt
		})
		.from(attempts)
		.where(eq(attempts.quizId, quizId))
		.orderBy(desc(attempts.submittedAt))
		.limit(5)
		.all();

	const publicQuestions: PublicQuestion[] = questionRows.map((row) => {
		const payload = row.payload;
		if (payload.type === 'multiple_select') {
			return {
				id: row.id,
				orderIndex: row.orderIndex,
				type: 'multiple_select',
				prompt: payload.prompt,
				options: payload.options
			};
		}

		const parsed = parseCodeTemplate(payload.codeTemplate);
		return {
			id: row.id,
			orderIndex: row.orderIndex,
			type: 'code_gap',
			prompt: payload.prompt,
			segments: parsed.segments,
			gapCount: payload.answers.length
		};
	});

	return {
		id: quiz.id,
		title: quiz.title,
		description: quiz.description,
		createdAt: quiz.createdAt,
		questions: publicQuestions,
		recentAttempts
	};
}

export function deleteQuiz(quizId: number, db: AppDatabase = getDb()): boolean {
	const deleted = db
		.delete(quizzes)
		.where(eq(quizzes.id, quizId))
		.returning({ id: quizzes.id })
		.get();
	return Boolean(deleted);
}

function setsEqual(a: string[], b: string[]): boolean {
	if (a.length !== b.length) return false;
	const setA = new Set(a);
	if (setA.size !== b.length) return false;
	return b.every((item) => setA.has(item));
}

/**
 * Grades a quiz submission against stored answers and records the attempt + proctoring telemetry via Drizzle.
 */
export function gradeQuizSubmission(
	quizId: number,
	submitted: SubmittedAnswerMap,
	db: AppDatabase = getDb(),
	rawTelemetry?: unknown
): QuizGradeResult | null {
	const parsedTelemetry =
		rawTelemetry !== undefined && rawTelemetry !== null
			? ProctoringTelemetrySchema.parse(rawTelemetry)
			: null;

	const quiz = db.select({ id: quizzes.id }).from(quizzes).where(eq(quizzes.id, quizId)).get();
	if (!quiz) return null;

	const questionRows = db
		.select()
		.from(questions)
		.where(eq(questions.quizId, quizId))
		.orderBy(asc(questions.orderIndex))
		.all();

	let score = 0;
	const results: GradedQuestionResult[] = questionRows.map((row) => {
		const payload = row.payload;
		if (payload.type === 'multiple_select') {
			const selected = submitted.multipleSelect?.[row.id] ?? [];
			const isCorrect = setsEqual(selected, payload.correctAnswers);
			if (isCorrect) score += 1;
			return {
				questionId: row.id,
				type: 'multiple_select',
				isCorrect,
				explanation: payload.explanation,
				submittedMultipleSelect: selected,
				correctMultipleSelect: payload.correctAnswers
			};
		}

		const rawGaps = submitted.codeGap?.[row.id] ?? [];
		const submittedGaps = payload.answers.map((_, idx) => (rawGaps[idx] ?? '').trim());
		const isCorrect = payload.answers.every(
			(expected, idx) => submittedGaps[idx] === expected.trim()
		);
		if (isCorrect) score += 1;
		return {
			questionId: row.id,
			type: 'code_gap',
			isCorrect,
			explanation: payload.explanation,
			submittedCodeGaps: submittedGaps,
			correctCodeGaps: payload.answers
		};
	});

	const proctoringSummary: ProctoringSummary = {
		multiScreenStatus: parsedTelemetry?.latestMultiScreenStatus ?? 'unknown',
		fullscreenExitCount: parsedTelemetry?.fullscreenExitCount ?? 0,
		tabSwitchCount: parsedTelemetry?.tabSwitchCount ?? 0,
		windowBlurCount: parsedTelemetry?.windowBlurCount ?? 0,
		events: parsedTelemetry?.events ?? [],
		terminationReason: parsedTelemetry?.terminationReason ?? null
	};

	const totalQuestions = questionRows.length;
	const insertedAttempt = db
		.insert(attempts)
		.values({
			quizId,
			score,
			totalQuestions,
			multiScreenStatus: proctoringSummary.multiScreenStatus,
			fullscreenExitCount: proctoringSummary.fullscreenExitCount,
			tabSwitchCount: proctoringSummary.tabSwitchCount,
			windowBlurCount: proctoringSummary.windowBlurCount,
			proctoringEvents: proctoringSummary.events,
			terminationReason: proctoringSummary.terminationReason
		})
		.returning({ id: attempts.id })
		.get();

	return {
		attemptId: insertedAttempt.id,
		score,
		totalQuestions,
		results,
		proctoringSummary
	};
}
