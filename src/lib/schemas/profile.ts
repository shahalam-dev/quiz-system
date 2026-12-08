import { z } from 'zod';

export const ProfileUpdateSchema = z.object({
	displayName: z
		.string()
		.trim()
		.min(1, 'Display name is required')
		.max(60, 'Display name must be 60 characters or fewer'),
	role: z
		.string()
		.trim()
		.max(80, 'Role must be 80 characters or fewer')
		.optional()
		.transform((val) => (val && val.length > 0 ? val : undefined))
});

export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;
