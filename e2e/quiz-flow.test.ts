import { expect, test } from '@playwright/test';

test('settings gear modal: set profile, load/import quiz, take quiz, and delete', async ({ page }) => {
	const pageErrors: Error[] = [];
	page.on('pageerror', (err) => pageErrors.push(err));

	await page.goto('/', { waitUntil: 'networkidle' });

	// 1. Quiz import UI is hidden until the Settings gear button is clicked
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByLabel('Quiz Payload JSON')).toHaveCount(0);

	// 2. Open Settings modal via the gear button and set profile
	await page.getByRole('button', { name: 'Settings', exact: true }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toBeVisible();

	await dialog.getByLabel('Display Name').fill('Shahalam');
	await dialog.getByLabel('Role / Focus (optional)').fill('SvelteKit Engineer');
	await dialog.getByRole('button', { name: 'Save Profile' }).click();
	await expect(dialog.getByRole('status')).toContainText('Profile updated!');
	await expect(page.locator('.profile-pill')).toHaveText('Shahalam');

	// 3. Switch to Load Quiz tab and verify QuizImportSchema validation error
	await dialog.getByRole('tab', { name: 'Load Quiz' }).click();
	await dialog.getByLabel('Quiz Payload JSON').fill(
		JSON.stringify({
			title: 'Broken Quiz',
			questions: [
				{
					type: 'code_gap',
					codeTemplate: 'const x = 1;',
					answers: ['1']
				}
			]
		})
	);
	await dialog.getByRole('button', { name: 'Import Quiz' }).click();
	await expect(dialog.getByRole('alert')).toContainText('Validation failed');

	// 4. Load valid sample quiz and import it from the Settings modal
	await dialog.getByRole('button', { name: 'Load Sample' }).click();
	await dialog.getByRole('button', { name: 'Import Quiz' }).click();
	await expect(dialog.getByText('Quiz imported successfully!')).toBeVisible();

	// 5. Follow link to take quiz and start in fullscreen
	await dialog.getByRole('link', { name: /Take quiz now/ }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('heading', { name: 'Svelte 5 & TypeScript Fundamentals' })).toBeVisible();
	await page.getByRole('button', { name: 'Start Quiz in Fullscreen' }).click();

	// 6. Answer multiple_select and code_gap questions
	await page.getByLabel('$state', { exact: true }).check();
	await page.getByLabel('$derived', { exact: true }).check();
	await page.getByLabel('Question 2 gap 1').fill('select');
	await page.getByLabel('Question 2 gap 2').fill('where');

	await page.getByRole('button', { name: 'Submit Answers' }).click();

	// 7. Verify server-side grading and explanations
	await expect(page.getByRole('status')).toContainText('Score: 2 / 2');
	await expect(page.getByText('$state and $derived are Svelte 5 runes')).toBeVisible();
	await expect(page.getByText('Drizzle uses .select() followed by .from(...)')).toBeVisible();

	// 8. Return home, verify attempt counter, and delete quiz
	await page.getByRole('link', { name: /Back to Quizzes/ }).click();
	await expect(page.getByText('1 attempts')).toBeVisible();
	await expect(page.getByText('Latest: 2/2')).toBeVisible();

	await page.getByRole('button', { name: 'Delete' }).first().click();
	await expect(page.getByText('Svelte 5 & TypeScript Fundamentals')).toHaveCount(0);
	expect(pageErrors).toEqual([]);
});
