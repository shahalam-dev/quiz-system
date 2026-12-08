<script lang="ts">
	import type { MultiScreenStatus } from '$lib/schemas/proctoring';

	interface Props {
		mode: 'precheck' | 'paused';
		multiScreenStatus: MultiScreenStatus;
		isFullscreen: boolean;
		errorMessage?: string | null;
		onStart: () => void;
	}

	let { mode, multiScreenStatus, isFullscreen, errorMessage = null, onStart }: Props = $props();

	const isBlockedByMultiScreen = $derived(multiScreenStatus === 'multi');

	const screenLabel = $derived.by(() => {
		if (multiScreenStatus === 'single') return 'Single screen verified';
		if (multiScreenStatus === 'multi') return 'Multiple screens detected';
		return 'Unsupported browser (multi-screen status: unknown)';
	});

	const screenBadgeClass = $derived.by(() => {
		if (multiScreenStatus === 'single') return 'badge badge-success';
		if (multiScreenStatus === 'multi') return 'badge badge-error';
		return 'badge badge-warning';
	});

	const fullscreenStatus = $derived.by(() => {
		if (isFullscreen) {
			return {
				label: mode === 'precheck' ? 'Ready to go' : 'Active',
				badgeClass: 'badge badge-success'
			};
		}
		if (mode === 'precheck' && !isBlockedByMultiScreen && !errorMessage) {
			return { label: 'Ready to go', badgeClass: 'badge badge-success' };
		}
		return { label: 'Required to continue', badgeClass: 'badge badge-error' };
	});
</script>

<section
	class="card gate-panel"
	role={mode === 'paused' ? 'alertdialog' : 'region'}
	aria-labelledby="proctoring-gate-title"
>
	<h2 id="proctoring-gate-title">
		{mode === 'precheck' ? 'Quiz Environment Check' : 'Quiz Paused: Environment Requirement'}
	</h2>

	<p class="gate-intro">
		{#if mode === 'precheck'}
			This quiz requires single-screen mode and fullscreen view. Switching tabs will terminate
			the quiz and auto-submit your current answers. Focus losses and fullscreen exits are recorded
			with your attempt.
		{:else}
			Your quiz responses are preserved. Resolve the requirement(s) below and return to fullscreen
			to continue answering questions.
		{/if}
	</p>

	<ul class="check-list">
		<li class="check-item">
			<span>Display Setup</span>
			<span class={screenBadgeClass} data-testid="multiscreen-status">{screenLabel}</span>
		</li>
		<li class="check-item">
			<span>Fullscreen Mode</span>
			<span class={fullscreenStatus.badgeClass} data-testid="fullscreen-status">
				{fullscreenStatus.label}
			</span>
		</li>
	</ul>

	{#if isBlockedByMultiScreen}
		<div class="alert alert-error" role="alert">
			Multiple screens detected. Disconnect extra monitors or close extended displays to
			{mode === 'precheck' ? ' start' : ' resume'} this quiz.
		</div>
	{:else if multiScreenStatus === 'unknown'}
		<div class="alert alert-warning" role="status">
			Unsupported browser: multi-screen detection is unavailable in this browser. You may continue,
			and your display status will be logged as <strong>unknown</strong>.
		</div>
	{/if}

	{#if errorMessage}
		<div class="alert alert-error" role="alert">{errorMessage}</div>
	{/if}

	<div class="gate-actions">
		<button
			type="button"
			class="btn btn-primary"
			disabled={isBlockedByMultiScreen}
			onclick={onStart}
		>
			{mode === 'precheck' ? 'Start Quiz in Fullscreen' : 'Resume Quiz in Fullscreen'}
		</button>
	</div>
</section>

<style>
	.gate-panel {
		margin-bottom: 1.25rem;
	}

	.gate-panel h2 {
		margin: 0 0 0.5rem;
		font-size: 1.2rem;
	}

	.gate-intro {
		margin: 0 0 1rem;
		color: var(--text-muted);
		font-size: 0.94rem;
	}

	.check-list {
		list-style: none;
		padding: 0;
		margin: 0 0 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.check-item {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		padding: 0.65rem 0.85rem;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--surface-subtle);
		font-weight: 500;
		font-size: 0.92rem;
	}

	.gate-actions {
		display: flex;
		gap: 0.75rem;
	}
</style>
