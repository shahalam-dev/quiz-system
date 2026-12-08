<script lang="ts">
	import type { PublicQuestion, GradedQuestionResult } from '$lib/server/quizService';

	type MultipleSelectPublic = Extract<PublicQuestion, { type: 'multiple_select' }>;

	interface Props {
		question: MultipleSelectPublic;
		questionNumber: number;
		result?: GradedQuestionResult;
		selected?: string[];
	}

	let {
		question,
		questionNumber,
		result,
		selected = $bindable<string[]>([])
	}: Props = $props();

	function toggleOption(option: string) {
		if (selected.includes(option)) {
			selected = selected.filter((item) => item !== option);
		} else {
			selected = [...selected, option];
		}
	}
</script>

<section class="card question-card" data-question-id={question.id}>
	<div class="question-header">
		<span class="badge">Q{questionNumber} &middot; Multiple Select</span>
		{#if result}
			<span class="badge {result.isCorrect ? 'badge-success' : 'badge-error'}">
				{result.isCorrect ? 'Correct' : 'Incorrect'}
			</span>
		{/if}
	</div>

	<h2 class="prompt">{question.prompt}</h2>

	<div class="options-list">
		{#each question.options as option (option)}
			{@const isChecked = selected.includes(option)}
			{@const isExpected = result?.correctMultipleSelect?.includes(option) ?? false}
			<label
				class="option-row"
				class:option-correct={result && isExpected}
				class:option-wrong={result && isChecked && !isExpected}
			>
				<input
					type="checkbox"
					name={`q_${question.id}_ms`}
					value={option}
					checked={isChecked}
					onchange={() => toggleOption(option)}
				/>
				<span>{option}</span>
			</label>
		{/each}
	</div>

	{#if result?.explanation}
		<p class="explanation"><strong>Explanation:</strong> {result.explanation}</p>
	{/if}
</section>

<style>
	.question-card {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}

	.question-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.prompt {
		margin: 0;
		font-size: 1.08rem;
	}

	.options-list {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}

	.option-row {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		padding: 0.65rem 0.85rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		cursor: pointer;
	}

	.option-row:hover {
		background: var(--surface-subtle);
	}

	.option-correct {
		border-color: var(--success-border);
		background: var(--success-bg);
	}

	.option-wrong {
		border-color: var(--danger-border);
		background: var(--danger-bg);
	}

	.explanation {
		margin: 0;
		padding: 0.7rem 0.85rem;
		border-radius: 8px;
		background: var(--surface-subtle);
		font-size: 0.9rem;
		color: var(--text-muted);
	}
</style>
