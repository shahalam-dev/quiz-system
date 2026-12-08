import { desc, eq } from 'drizzle-orm';
import { ProfileUpdateSchema } from '$lib/schemas/profile';
import { getDb, type AppDatabase } from './db';
import { profiles } from './db/schema';

export interface UserProfile {
	id: number;
	displayName: string;
	role: string | null;
	updatedAt: Date;
}

export function getProfile(db: AppDatabase = getDb()): UserProfile | null {
	const row = db.select().from(profiles).orderBy(desc(profiles.id)).limit(1).get();
	return row ?? null;
}

export function saveProfile(rawInput: unknown, db: AppDatabase = getDb()): UserProfile {
	const parsed = ProfileUpdateSchema.parse(rawInput);
	const existing = getProfile(db);

	if (existing) {
		return db
			.update(profiles)
			.set({
				displayName: parsed.displayName,
				role: parsed.role ?? null,
				updatedAt: new Date()
			})
			.where(eq(profiles.id, existing.id))
			.returning()
			.get();
	}

	return db
		.insert(profiles)
		.values({
			displayName: parsed.displayName,
			role: parsed.role ?? null
		})
		.returning()
		.get();
}
