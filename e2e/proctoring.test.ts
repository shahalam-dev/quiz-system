import { expect, test, type Page } from '@playwright/test';

const PROCTORING_TEST_QUIZ_TITLE = 'Proctoring E2E Quiz';

const proctoringQuizPayload = {
	title: PROCTORING_TEST_QUIZ_TITLE,
	description: 'Quiz used for proctoring gate E2E tests.',
	questions: [
		{
			type: 'multiple_select',
			prompt: 'Which runes are valid in Svelte 5 Runes mode?',
			options: ['$state', '$derived', '$:', 'export let'],
			correctAnswers: ['$state', '$derived'],
			explanation: '$state and $derived are Svelte 5 runes.'
		},
		{
			type: 'code_gap',
			prompt: 'Complete the Drizzle ORM query.',
			codeTemplate: 'const quiz = db.{{gap_1}}().from(quizzes).{{gap_2}}(eq(quizzes.id, id)).get();',
			answers: ['select', 'where'],
			explanation: 'Drizzle uses .select() followed by .where(...).'
		}
	]
};

async function importProctoringQuizAndOpen(page: Page): Promise<void> {
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Settings', exact: true }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('tab', { name: 'Load Quiz' }).click();
	await dialog.getByLabel('Quiz Payload JSON').fill(JSON.stringify(proctoringQuizPayload));
	await dialog.getByRole('button', { name: 'Import Quiz' }).click();
	await expect(dialog.getByText('Quiz imported successfully!')).toBeVisible();
	await dialog.getByRole('link', { name: /Take quiz now/ }).click();
	await expect(page.getByRole('heading', { name: PROCTORING_TEST_QUIZ_TITLE })).toBeVisible();
}

test.describe('Quiz proctoring gates & telemetry', () => {
	test.afterEach(async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		const card = page.locator('article.quiz-card', { hasText: PROCTORING_TEST_QUIZ_TITLE });
		while ((await card.count()) > 0) {
			const previousCount = await card.count();
			await card.first().getByRole('button', { name: 'Delete' }).click();
			await expect(card).toHaveCount(previousCount - 1);
		}
	});

	test('blocks quiz start when multiple screens are detected', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(window.screen, 'isExtended', {
				get: () => true,
				configurable: true
			});
		});

		await importProctoringQuizAndOpen(page);

		await expect(page.getByTestId('multiscreen-status')).toHaveText('Multiple screens detected');
		await expect(page.getByTestId('fullscreen-status')).toHaveText('Required to continue');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-error/);
		await expect(page.getByRole('alert')).toContainText('Multiple screens detected');
		await expect(page.getByRole('button', { name: 'Start Quiz in Fullscreen' })).toBeDisabled();
		await expect(page.getByLabel('$state', { exact: true })).toHaveCount(0);
	});

	test('allows continuing with unknown status when browser lacks multi-screen API', async ({
		page
	}) => {
		await page.addInitScript(() => {
			Object.defineProperty(window.screen, 'isExtended', {
				get: () => undefined,
				configurable: true
			});
		});

		await importProctoringQuizAndOpen(page);

		await expect(page.getByTestId('multiscreen-status')).toContainText('Unsupported browser');
		await expect(page.getByTestId('fullscreen-status')).toHaveText('Ready to go');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-success/);
		await expect(page.getByRole('status')).toContainText('Unsupported browser');

		await page.getByRole('button', { name: 'Start Quiz in Fullscreen' }).click();
		await expect(page.getByTestId('proctoring-status-bar')).toBeVisible();

		await page.getByLabel('$state', { exact: true }).check();
		await page.getByLabel('$derived', { exact: true }).check();
		await page.getByLabel('Question 2 gap 1').fill('select');
		await page.getByLabel('Question 2 gap 2').fill('where');
		await page.getByRole('button', { name: 'Submit Answers' }).click();

		await expect(page.getByTestId('proctoring-summary')).toContainText('Display: unknown');
	});

	test('enforces fullscreen gate on exit, preserves answers, and logs blur events', async ({
		page
	}) => {
		await page.addInitScript(() => {
			Object.defineProperty(window.screen, 'isExtended', {
				get: () => false,
				configurable: true
			});
		});

		await importProctoringQuizAndOpen(page);

		// Pre-check shows green "Ready to go" before entering fullscreen
		await expect(page.getByTestId('fullscreen-status')).toHaveText('Ready to go');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-success/);

		// Start in fullscreen
		await page.getByRole('button', { name: 'Start Quiz in Fullscreen' }).click();
		await expect(page.getByTestId('proctoring-status-bar')).toBeVisible();
		expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);

		// Enter partial answers before triggering violations
		await page.getByLabel('$state', { exact: true }).check();
		await page.getByLabel('Question 2 gap 1').fill('select');

		// Simulate exiting fullscreen mid-quiz
		await page.evaluate(() => document.exitFullscreen());
		await expect(page.getByRole('alertdialog')).toContainText('Quiz Paused');
		await expect(page.getByTestId('fullscreen-status')).toHaveText('Required to continue');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-error/);
		await expect(page.getByLabel('$state', { exact: true })).toBeHidden();

		// Resume fullscreen and wait for active status bar before dispatching focus/visibility events
		await page.getByRole('button', { name: 'Resume Quiz in Fullscreen' }).click();
		await expect(page.getByTestId('proctoring-status-bar')).toBeVisible();
		await expect(page.getByLabel('$state', { exact: true })).toBeVisible();
		await expect(page.getByLabel('$state', { exact: true })).toBeChecked();
		await expect(page.getByLabel('Question 2 gap 1')).toHaveValue('select');

		// Simulate standalone window blur without hiding tab
		await page.evaluate(() => {
			window.dispatchEvent(new Event('blur'));
		});
		await page.waitForTimeout(220);

		await expect(page.getByTestId('live-tab-switch-count')).toContainText('Tab switches: 0');
		await expect(page.getByTestId('live-blur-count')).toContainText('Focus losses: 1');
		await expect(page.getByTestId('live-fs-exit-count')).toContainText('Fullscreen exits: 1');

		// Finish answering and submit
		await page.getByLabel('$derived', { exact: true }).check();
		await page.getByLabel('Question 2 gap 2').fill('where');
		await page.getByRole('button', { name: 'Submit Answers' }).click();

		await expect(page.getByRole('status').first()).toContainText('Score: 2 / 2');
		const summary = page.getByTestId('proctoring-summary');
		await expect(summary).toContainText('Display: single');
		await expect(summary).toContainText('Tab switches: 0');
		await expect(summary).toContainText('Focus losses: 1');
		await expect(summary).toContainText('Fullscreen exits: 1');
		expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
	});

	test('shows red Required to continue status when fullscreen entry is denied', async ({
		page
	}) => {
		await page.addInitScript(() => {
			Object.defineProperty(window.screen, 'isExtended', {
				get: () => false,
				configurable: true
			});
			Element.prototype.requestFullscreen = () =>
				Promise.reject(new DOMException('Fullscreen denied', 'NotAllowedError'));
		});

		await importProctoringQuizAndOpen(page);

		await expect(page.getByTestId('fullscreen-status')).toHaveText('Ready to go');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-success/);

		await page.getByRole('button', { name: 'Start Quiz in Fullscreen' }).click();

		await expect(page.getByRole('alert')).toContainText('Fullscreen permission was denied');
		await expect(page.getByTestId('fullscreen-status')).toHaveText('Required to continue');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-error/);
	});

	test('terminates and auto-submits the quiz when the tab is switched', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(window.screen, 'isExtended', {
				get: () => false,
				configurable: true
			});
		});

		await importProctoringQuizAndOpen(page);
		await page.getByRole('button', { name: 'Start Quiz in Fullscreen' }).click();
		await expect(page.getByTestId('proctoring-status-bar')).toBeVisible();

		// One correct answer before switching tabs
		await page.getByLabel('$state', { exact: true }).check();
		await page.getByLabel('$derived', { exact: true }).check();

		await page.evaluate(() => {
			window.dispatchEvent(new Event('blur'));
			Object.defineProperty(document, 'visibilityState', {
				value: 'hidden',
				configurable: true
			});
			document.dispatchEvent(new Event('visibilitychange'));
		});

		const summary = page.getByTestId('proctoring-summary');
		await expect(summary).toBeVisible();
		await expect(page.getByTestId('termination-notice')).toContainText('Quiz terminated');
		await expect(page.getByRole('status').first()).toContainText('Score: 1 / 2');
		await expect(summary).toContainText('Tab switches: 1');
		await expect(page.getByRole('button', { name: 'Submit Answers' })).toHaveCount(0);
		expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
	});

	test('shows green Ready to go when browser window is already fullscreen (F11)', async ({
		page
	}) => {
		await page.addInitScript(() => {
			Object.defineProperty(window.screen, 'isExtended', {
				get: () => false,
				configurable: true
			});
			const originalMatchMedia = window.matchMedia.bind(window);
			window.matchMedia = (query: string) =>
				query === '(display-mode: fullscreen)'
					? ({ ...originalMatchMedia(query), matches: true } as MediaQueryList)
					: originalMatchMedia(query);
			Element.prototype.requestFullscreen = () =>
				Promise.reject(new DOMException('Already fullscreen', 'NotAllowedError'));
		});

		await importProctoringQuizAndOpen(page);

		await expect(page.getByTestId('fullscreen-status')).toHaveText('Ready to go');
		await expect(page.getByTestId('fullscreen-status')).toHaveClass(/badge-success/);

		await page.getByRole('button', { name: 'Start Quiz in Fullscreen' }).click();
		await expect(page.getByTestId('proctoring-status-bar')).toBeVisible();
	});
});
