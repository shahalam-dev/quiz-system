<script lang="ts">
	import type { PublicQuestion, GradedQuestionResult } from '$lib/server/quizService';

	type CodeGapPublic = Extract<PublicQuestion, { type: 'code_gap' }>;

	interface Props {
		question: CodeGapPublic;
		questionNumber: number;
		result?: GradedQuestionResult;
		values?: string[];
	}

	let {
		question,
		questionNumber,
		result,
		values = $bindable<string[]>(Array.from({ length: question.gapCount }, () => ''))
	}: Props = $props();

	function handleInput(gapIndex: number, event: Event) {
		const target = event.currentTarget as HTMLInputElement;
		const next = [...values];
		next[gapIndex - 1] = target.value;
		values = next;
	}
</script>

<section class="card question-card" data-question-id={question.id}>
	<div class="question-header">
		<span class="badge">Q{questionNumber} &middot; Code Gap</span>
		{#if result}
			<span class="badge {result.isCorrect ? 'badge-success' : 'badge-error'}">
				{result.isCorrect ? 'Correct' : 'Incorrect'}
			</span>
		{/if}
	</div>

	{#if question.prompt}
		<h2 class="prompt">{question.prompt}</h2>
	{/if}

	<pre class="code-block"><code>{#each question.segments as segment}{#if segment.type === 'text'}{segment.value}{:else}<input
					class="gap-input"
					class:gap-correct={result && result.submittedCodeGaps?.[segment.index - 1] === result.correctCodeGaps?.[segment.index - 1]}
					class:gap-wrong={result && result.submittedCodeGaps?.[segment.index - 1] !== result.correctCodeGaps?.[segment.index - 1]}
					type="text"
					name={`q_${question.id}_gap_${segment.index}`}
					aria-label={`Question ${questionNumber} gap ${segment.index}`}
					placeholder={`gap ${segment.index}`}
					value={values[segment.index - 1] ?? ''}
					oninput={(e) => handleInput(segment.index, e)}
				/>{/if}{/each}</code></pre>

	{#if result && !result.isCorrect && result.correctCodeGaps}
		<div class="expected-answers">
			<strong>Expected gaps:</strong>
			{#each result.correctCodeGaps as expected, idx}
				<code>gap_{idx + 1}: {expected}</code>
			{/each}
		</div>
	{/if}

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

	.code-block {
		margin: 0;
		padding: 1rem 1.1rem;
		border-radius: 8px;
		background: var(--code-bg);
		color: var(--code-text);
		font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		font-size: 0.92rem;
		line-height: 1.75;
		overflow-x: auto;
	}

	.gap-input {
		display: inline-block;
		width: 11ch;
		min-width: 72px;
		padding: 0.15rem 0.45rem;
		margin: 0 0.15rem;
		border-radius: 5px;
		border: 1px solid #64748b;
		background: #1e293b;
		color: #f8fafc;
		font-family: inherit;
		font-size: 0.9em;
		vertical-align: baseline;
	}

	.gap-input:focus {
		outline: 2px solid #60a5fa;
		border-color: #60a5fa;
	}

	.gap-correct {
		border-color: #22c55e;
		background: #052e16;
	}

	.gap-wrong {
		border-color: #ef4444;
		background: #450a0a;
	}

	.expected-answers {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		align-items: center;
		font-size: 0.88rem;
		color: var(--text-muted);
	}

	.expected-answers code {
		background: var(--surface-subtle);
		padding: 0.15rem 0.45rem;
		border-radius: 4px;
		color: var(--text);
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
