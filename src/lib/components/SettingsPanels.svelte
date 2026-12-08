<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { UserProfile } from '$lib/server/profileService';
	import type { QuizSummary } from '$lib/server/quizService';
	import type { SettingsTab } from '$lib/state/settingsContext';
	import type { SubmitFunction } from '@sveltejs/kit';

	interface Props {
		profile: UserProfile | null;
		quizzes: QuizSummary[];
		activeTab?: SettingsTab;
		onClose?: () => void;
	}

	let {
		profile,
		quizzes,
		activeTab = $bindable<SettingsTab>('profile'),
		onClose
	}: Props = $props();

	let displayName = $state('');
	let role = $state('');
	let profileSaved = $state(false);
	let profileErrors = $state<string[]>([]);

	let payloadJson = $state('');
	let importErrors = $state<string[]>([]);
	let importedQuizId = $state<number | null>(null);

	$effect(() => {
		displayName = profile?.displayName ?? '';
		role = profile?.role ?? '';
	});

	const sampleQuiz = {
		title: 'Svelte 5 & TypeScript Fundamentals',
		description: 'Quick check on Svelte Runes and TypeScript utility patterns.',
		questions: [
			{
				type: 'multiple_select',
				prompt: 'Which runes are valid in Svelte 5 Runes mode?',
				options: ['$state', '$derived', '$:', 'export let'],
				correctAnswers: ['$state', '$derived'],
				explanation:
					'$state and $derived are Svelte 5 runes; $: and export let are legacy Svelte 4 syntax.'
			},
			{
				type: 'code_gap',
				prompt: 'Complete the Drizzle ORM query to fetch a quiz by ID.',
				codeTemplate:
					'const quiz = db.{{gap_1}}().from(quizzes).{{gap_2}}(eq(quizzes.id, id)).get();',
				answers: ['select', 'where'],
				explanation: 'Drizzle uses .select() followed by .from(...) and .where(...).'
			}
		]
	};

	function loadSample() {
		payloadJson = JSON.stringify(sampleQuiz, null, 2);
		importErrors = [];
		importedQuizId = null;
	}

	async function handleFileSelect(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		payloadJson = await file.text();
		importErrors = [];
		importedQuizId = null;
	}

	const handleProfileSubmit: SubmitFunction = () => {
		profileSaved = false;
		profileErrors = [];
		return async ({ result }) => {
			if (result.type === 'success') {
				profileSaved = true;
				await invalidateAll();
			} else if (result.type === 'failure') {
				const data = result.data as { profileErrors?: string[] } | undefined;
				profileErrors = data?.profileErrors ?? ['Failed to update profile.'];
			}
		};
	};

	const handleImportSubmit: SubmitFunction = () => {
		importErrors = [];
		importedQuizId = null;
		return async ({ result }) => {
			if (result.type === 'success') {
				const data = result.data as { importedQuizId?: number } | undefined;
				importedQuizId = data?.importedQuizId ?? null;
				payloadJson = '';
				await invalidateAll();
			} else if (result.type === 'failure') {
				const data = result.data as { importErrors?: string[] } | undefined;
				importErrors = data?.importErrors ?? ['Failed to import quiz.'];
			}
		};
	};
</script>

<div class="tabs" role="tablist" aria-label="Settings sections">
	<button
		type="button"
		role="tab"
		aria-selected={activeTab === 'profile'}
		class="tab-btn"
		class:tab-active={activeTab === 'profile'}
		onclick={() => (activeTab = 'profile')}
	>
		Set Profile
	</button>
	<button
		type="button"
		role="tab"
		aria-selected={activeTab === 'loadQuiz'}
		class="tab-btn"
		class:tab-active={activeTab === 'loadQuiz'}
		onclick={() => (activeTab = 'loadQuiz')}
	>
		Load Quiz
	</button>
</div>

{#if activeTab === 'profile'}
	<section class="panel" aria-label="Set Profile">
		{#if profileSaved}
			<div class="alert alert-success" role="status">Profile updated!</div>
		{/if}

		{#if profileErrors.length > 0}
			<div class="alert alert-error" role="alert">
				<strong>Profile error:</strong>
				<ul class="error-list">
					{#each profileErrors as message}
						<li>{message}</li>
					{/each}
				</ul>
			</div>
		{/if}

		<form
			method="POST"
			action="/settings?/updateProfile"
			use:enhance={handleProfileSubmit}
			class="form-stack"
		>
			<label class="field-label">
				<span>Display Name</span>
				<input
					type="text"
					name="displayName"
					bind:value={displayName}
					placeholder="e.g. Alex"
					required
				/>
			</label>

			<label class="field-label">
				<span>Role / Focus (optional)</span>
				<input
					type="text"
					name="role"
					bind:value={role}
					placeholder="e.g. Full-Stack Svelte Developer"
				/>
			</label>

			<button type="submit" class="btn btn-primary">Save Profile</button>
		</form>
	</section>
{:else}
	<section class="panel" aria-label="Load Quiz">
		<div class="load-header">
			<h3>Import Quiz JSON</h3>
			<button type="button" class="btn btn-secondary" onclick={loadSample}>Load Sample</button>
		</div>

		{#if importedQuizId}
			<div class="alert alert-success" role="status">
				Quiz imported successfully!
				<a href={`/quizzes/${importedQuizId}`} onclick={() => onClose?.()}>
					Take quiz now &rarr;
				</a>
			</div>
		{/if}

		{#if importErrors.length > 0}
			<div class="alert alert-error" role="alert">
				<strong>Validation failed:</strong>
				<ul class="error-list">
					{#each importErrors as message}
						<li>{message}</li>
					{/each}
				</ul>
			</div>
		{/if}

		<form
			method="POST"
			action="/settings?/importQuiz"
			use:enhance={handleImportSubmit}
			class="form-stack"
		>
			<label class="field-label">
				<span>Upload `.json` file (optional)</span>
				<input type="file" accept="application/json,.json" onchange={handleFileSelect} />
			</label>

			<label class="field-label">
				<span>Quiz Payload JSON</span>
				<textarea
					name="payloadJson"
					rows="10"
					bind:value={payloadJson}
					placeholder="Paste quiz JSON matching QuizImportSchema..."
				></textarea>
			</label>

			<button type="submit" class="btn btn-primary">Import Quiz</button>
		</form>

		{#if quizzes.length > 0}
			<div class="loaded-quizzes">
				<h3>Available Quizzes</h3>
				<ul class="quick-list">
					{#each quizzes as quiz (quiz.id)}
						<li>
							<span>{quiz.title} ({quiz.questionCount} questions)</span>
							<a
								class="btn btn-secondary"
								href={`/quizzes/${quiz.id}`}
								onclick={() => onClose?.()}
							>
								Open
							</a>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</section>
{/if}

<style>
	.tabs {
		display: flex;
		gap: 0.5rem;
		border-bottom: 1px solid var(--border);
		padding-bottom: 0.75rem;
		margin-bottom: 1rem;
	}

	.tab-btn {
		padding: 0.45rem 0.9rem;
		border-radius: 8px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text-muted);
		font-weight: 600;
		font-size: 0.9rem;
		cursor: pointer;
	}

	.tab-active {
		background: var(--primary);
		border-color: var(--primary);
		color: #fff;
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.load-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.load-header h3,
	.loaded-quizzes h3 {
		margin: 0;
		font-size: 1rem;
	}

	.form-stack {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.field-label {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		font-size: 0.9rem;
		font-weight: 600;
	}

	input[type='text'],
	textarea {
		width: 100%;
		padding: 0.65rem 0.75rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		font-size: 0.9rem;
	}

	textarea {
		font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		font-size: 0.84rem;
		resize: vertical;
	}

	.error-list {
		margin: 0.4rem 0 0;
		padding-left: 1.2rem;
	}

	.loaded-quizzes {
		border-top: 1px solid var(--border);
		padding-top: 0.85rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.quick-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}

	.quick-list li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.5rem 0.65rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		font-size: 0.88rem;
	}
</style>
