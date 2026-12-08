import { fail } from '@sveltejs/kit';
import { ZodError } from 'zod';
import { getProfile, saveProfile } from '$lib/server/profileService';
import { importQuiz } from '$lib/server/quizService';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return {
		profile: getProfile()
	};
};

function formatZodIssues(err: ZodError): string[] {
	return err.issues.map((issue) => {
		const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
		return `${path}${issue.message}`;
	});
}

export const actions: Actions = {
	updateProfile: async ({ request }) => {
		const formData = await request.formData();
		const displayName = String(formData.get('displayName') ?? '');
		const role = String(formData.get('role') ?? '');

		try {
			const profile = saveProfile({ displayName, role });
			return {
				profileSaved: true,
				profile
			};
		} catch (error) {
			if (error instanceof ZodError) {
				return fail(400, {
					profileErrors: formatZodIssues(error),
					displayName,
					role
				});
			}
			throw error;
		}
	},

	importQuiz: async ({ request }) => {
		const formData = await request.formData();
		const rawJson = String(formData.get('payloadJson') ?? '').trim();

		if (!rawJson) {
			return fail(400, {
				rawJson,
				importErrors: ['Please paste or upload a quiz JSON payload.']
			});
		}

		let parsedJson: unknown;
		try {
			parsedJson = JSON.parse(rawJson);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Invalid JSON syntax';
			return fail(400, {
				rawJson,
				importErrors: [`JSON parse error: ${message}`]
			});
		}

		try {
			const created = importQuiz(parsedJson);
			return {
				importedQuizId: created.id
			};
		} catch (error) {
			if (error instanceof ZodError) {
				return fail(400, {
					rawJson,
					importErrors: formatZodIssues(error)
				});
			}
			throw error;
		}
	}
};
