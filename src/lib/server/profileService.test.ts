import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDatabase } from './db';
import { getProfile, saveProfile } from './profileService';

describe('profileService (SQLite + Drizzle)', () => {
	let db: AppDatabase;

	beforeEach(() => {
		db = createDb(':memory:');
		migrate(db, { migrationsFolder: './drizzle' });
	});

	it('creates and updates the active profile via Drizzle', () => {
		expect(getProfile(db)).toBeNull();

		const created = saveProfile({ displayName: 'Ada', role: 'Systems Engineer' }, db);
		expect(created.displayName).toBe('Ada');
		expect(created.role).toBe('Systems Engineer');

		const updated = saveProfile({ displayName: 'Ada Lovelace', role: '' }, db);
		expect(updated.id).toBe(created.id);
		expect(updated.displayName).toBe('Ada Lovelace');
		expect(updated.role).toBeNull();
	});

	it('rejects empty displayName via ProfileUpdateSchema', () => {
		expect(() => saveProfile({ displayName: '   ' }, db)).toThrow();
		expect(getProfile(db)).toBeNull();
	});
});
