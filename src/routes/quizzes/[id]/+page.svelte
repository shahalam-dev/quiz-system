<script lang="ts">
	import { enhance } from '$app/forms';
	import CodeGapQuestion from '$lib/components/CodeGapQuestion.svelte';
	import MultipleSelectQuestion from '$lib/components/MultipleSelectQuestion.svelte';
	import type { GradedQuestionResult } from '$lib/server/quizService';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	let { data, form }: Props = $props();

	let msAnswers = $state<Record<number, string[]>>({});
	let gapAnswers = $state<Record<number, string[]>>({});

	const gradeResult = $derived(
		form && 'gradeResult' in form && form.gradeResult ? form.gradeResult : null
	);

	const resultByQuestionId = $derived.by(() => {
		const map = new Map<number, GradedQuestionResult>();
		if (gradeResult) {
			for (const item of gradeResult.results) {
				map.set(item.questionId, item);
			}
		}
		return map;
	});

	function resetResponses() {
		msAnswers = {};
		gapAnswers = {};
	}
</script>

<div class="quiz-nav">
	<a href="/">&larr; Back to Quizzes</a>
</div>

<header class="quiz-header card">
	<h1>{data.quiz.title}</h1>
	{#if data.quiz.description}
		<p class="quiz-desc">{data.quiz.description}</p>
	{/if}
	<div class="quiz-meta">
		<span class="badge">{data.quiz.questions.length} questions</span>
		{#if data.quiz.recentAttempts.length > 0}
			<span class="badge">
				Last attempt: {data.quiz.recentAttempts[0].score}/{data.quiz.recentAttempts[0].totalQuestions}
			</span>
		{/if}
	</div>
</header>

{#if gradeResult}
	<div
		class="alert {gradeResult.score === gradeResult.totalQuestions ? 'alert-success' : 'alert-error'}"
		role="status"
	>
		<strong>Score: {gradeResult.score} / {gradeResult.totalQuestions}</strong>
		({Math.round((gradeResult.score / gradeResult.totalQuestions) * 100)}%)
	</div>
{/if}

<form
	method="POST"
	action="?/submit"
	use:enhance={() => {
		return async ({ update }) => {
			await update({ reset: false });
		};
	}}
	class="questions-form"
>
	{#each data.quiz.questions as question, index (question.id)}
		{#if question.type === 'multiple_select'}
			<MultipleSelectQuestion
				{question}
				questionNumber={index + 1}
				result={resultByQuestionId.get(question.id)}
				bind:selected={
					() => msAnswers[question.id] ?? [],
					(val) => {
						msAnswers = { ...msAnswers, [question.id]: val };
					}
				}
			/>
		{:else}
			<CodeGapQuestion
				{question}
				questionNumber={index + 1}
				result={resultByQuestionId.get(question.id)}
				bind:values={
					() =>
						gapAnswers[question.id] ??
						Array.from({ length: question.gapCount }, () => ''),
					(val) => {
						gapAnswers = { ...gapAnswers, [question.id]: val };
					}
				}
			/>
		{/if}
	{/each}

	<div class="submit-bar">
		<button type="submit" class="btn btn-primary">Submit Answers</button>
		<button type="button" class="btn btn-secondary" onclick={resetResponses}>
			Clear Answers
		</button>
	</div>
</form>

<style>
	.quiz-nav {
		margin-bottom: 1rem;
	}

	.quiz-header {
		margin-bottom: 1.25rem;
	}

	.quiz-header h1 {
		margin: 0 0 0.35rem;
		font-size: 1.65rem;
	}

	.quiz-desc {
		margin: 0 0 0.75rem;
		color: var(--text-muted);
	}

	.quiz-meta {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.questions-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.submit-bar {
		display: flex;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
</style>
