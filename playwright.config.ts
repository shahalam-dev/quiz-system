import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: './e2e',
	workers: 1,
	timeout: 30_000,
	use: {
		baseURL: 'http://127.0.0.1:4173'
	},
	webServer: {
		command:
			'DATABASE_URL=./data/e2e-test.db ./node_modules/.bin/drizzle-kit push --force && DATABASE_URL=./data/e2e-test.db ./node_modules/.bin/vite dev --port 4173 --host 127.0.0.1',
		port: 4173,
		reuseExistingServer: false
	}
});
