import { fail } from '@sveltejs/kit';
import { deleteQuiz, listQuizzes } from '$lib/server/quizService';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return {
		quizzes: listQuizzes()
	};
};

export const actions: Actions = {
	delete: async ({ request }) => {
		const formData = await request.formData();
		const quizId = Number(formData.get('quizId'));

		if (!Number.isInteger(quizId) || quizId <= 0) {
			return fail(400, { deleteError: 'Invalid quiz ID.' });
		}

		const removed = deleteQuiz(quizId);
		if (!removed) {
			return fail(404, { deleteError: 'Quiz not found.' });
		}

		return { deletedQuizId: quizId };
	}
};
