import { error, fail } from '@sveltejs/kit';
import { ProctoringTelemetrySchema } from '$lib/schemas/proctoring';
import {
	getPublicQuizById,
	gradeQuizSubmission,
	type SubmittedAnswerMap
} from '$lib/server/quizService';
import type { Actions, PageServerLoad } from './$types';

function parseQuizId(rawId: string): number {
	const id = Number(rawId);
	if (!Number.isInteger(id) || id <= 0) {
		error(404, 'Quiz not found');
	}
	return id;
}

export const load: PageServerLoad = ({ params }) => {
	const quizId = parseQuizId(params.id);
	const quiz = getPublicQuizById(quizId);
	if (!quiz) {
		error(404, 'Quiz not found');
	}

	return { quiz };
};

export const actions: Actions = {
	submit: async ({ params, request }) => {
		const quizId = parseQuizId(params.id);
		const quiz = getPublicQuizById(quizId);
		if (!quiz) {
			return fail(404, { error: 'Quiz not found' });
		}

		const formData = await request.formData();
		const submitted: SubmittedAnswerMap = {
			multipleSelect: {},
			codeGap: {}
		};

		for (const question of quiz.questions) {
			if (question.type === 'multiple_select') {
				submitted.multipleSelect![question.id] = formData
					.getAll(`q_${question.id}_ms`)
					.map((v) => String(v));
			} else {
				const gapValues: string[] = [];
				for (let idx = 1; idx <= question.gapCount; idx += 1) {
					gapValues.push(String(formData.get(`q_${question.id}_gap_${idx}`) ?? ''));
				}
				submitted.codeGap![question.id] = gapValues;
			}
		}

		const rawTelemetryField = formData.get('proctoringTelemetry');
		let parsedTelemetry: unknown = undefined;
		if (typeof rawTelemetryField === 'string' && rawTelemetryField.trim().length > 0) {
			let rawJson: unknown;
			try {
				rawJson = JSON.parse(rawTelemetryField);
			} catch {
				return fail(400, { error: 'Invalid proctoring telemetry JSON' });
			}

			const validated = ProctoringTelemetrySchema.safeParse(rawJson);
			if (!validated.success) {
				return fail(400, { error: 'Invalid proctoring telemetry payload' });
			}
			parsedTelemetry = validated.data;
		}

		const gradeResult = gradeQuizSubmission(quizId, submitted, undefined, parsedTelemetry);
		if (!gradeResult) {
			return fail(404, { error: 'Quiz not found' });
		}

		return { gradeResult };
	}
};
