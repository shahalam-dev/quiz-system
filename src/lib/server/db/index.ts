import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

export type AppDatabase = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as {
	__quizAppDb?: AppDatabase;
};

export function createDb(dbPath = process.env.DATABASE_URL ?? './data/quiz.db') {
	if (dbPath !== ':memory:') {
		mkdirSync(dirname(dbPath), { recursive: true });
	}
	const sqlite = new Database(dbPath);
	sqlite.pragma('foreign_keys = ON');
	return drizzle(sqlite, { schema });
}

export function getDb(): AppDatabase {
	if (!globalForDb.__quizAppDb) {
		globalForDb.__quizAppDb = createDb();
	}
	return globalForDb.__quizAppDb;
}
