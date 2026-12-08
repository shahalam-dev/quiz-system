<script lang="ts">
	import { getContext } from 'svelte';
	import { enhance } from '$app/forms';
	import { SETTINGS_CONTEXT_KEY, type SettingsContext } from '$lib/state/settingsContext';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	const settings = getContext<SettingsContext>(SETTINGS_CONTEXT_KEY);
</script>

<section class="page-header">
	<div>
		<h1>Quizzes</h1>
		<p class="subtitle">
			{#if data.profile}
				Welcome back, <strong>{data.profile.displayName}</strong>
				{#if data.profile.role}
					({data.profile.role})
				{/if}
				&middot;
			{/if}
			Practice with instant server-side grading. Use the gear icon to manage your profile or load quizzes.
		</p>
	</div>
</section>

<section class="quiz-list">
	<h2>Available Quizzes ({data.quizzes.length})</h2>

	{#if data.quizzes.length === 0}
		<div class="card empty-state">
			<p>No quizzes loaded yet. Open Settings via the gear icon to import or load a quiz.</p>
			<button
				type="button"
				class="btn btn-primary"
				onclick={() => settings.openSettings('loadQuiz')}
			>
				Open Settings &rarr; Load Quiz
			</button>
		</div>
	{:else}
		<div class="cards-stack">
			{#each data.quizzes as quiz (quiz.id)}
				<article class="card quiz-card">
					<div class="quiz-card-body">
						<h3>
							<a href={`/quizzes/${quiz.id}`}>{quiz.title}</a>
						</h3>
						{#if quiz.description}
							<p class="quiz-desc">{quiz.description}</p>
						{/if}
						<div class="meta-row">
							<span class="badge">{quiz.questionCount} questions</span>
							<span class="badge">{quiz.attemptCount} attempts</span>
							{#if quiz.latestScore !== null}
								<span class="badge badge-success">
									Latest: {quiz.latestScore}/{quiz.questionCount}
								</span>
							{/if}
						</div>
					</div>
					<div class="quiz-card-actions">
						<a class="btn btn-primary" href={`/quizzes/${quiz.id}`}>Start Quiz</a>
						<form method="POST" action="?/delete" use:enhance>
							<input type="hidden" name="quizId" value={quiz.id} />
							<button class="btn btn-danger" type="submit">Delete</button>
						</form>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</section>

<style>
	.page-header {
		margin-bottom: 1.5rem;
	}

	h1 {
		margin: 0 0 0.25rem;
		font-size: 1.75rem;
	}

	h2 {
		margin: 0 0 0.85rem;
		font-size: 1.15rem;
	}

	.subtitle {
		margin: 0;
		color: var(--text-muted);
	}

	.cards-stack {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}

	.quiz-card {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
	}

	.quiz-card h3 {
		margin: 0 0 0.35rem;
		font-size: 1.08rem;
	}

	.quiz-desc {
		margin: 0 0 0.65rem;
		color: var(--text-muted);
		font-size: 0.92rem;
	}

	.meta-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.quiz-card-actions {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		flex-shrink: 0;
	}

	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.85rem;
	}

	.empty-state p {
		margin: 0;
		color: var(--text-muted);
	}
</style>
