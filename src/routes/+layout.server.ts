import { getProfile } from '$lib/server/profileService';
import { listQuizzes } from '$lib/server/quizService';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = () => {
	return {
		profile: getProfile(),
		quizzes: listQuizzes()
	};
};
