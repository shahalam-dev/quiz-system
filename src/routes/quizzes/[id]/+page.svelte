<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import CodeGapQuestion from '$lib/components/CodeGapQuestion.svelte';
	import MultipleSelectQuestion from '$lib/components/MultipleSelectQuestion.svelte';
	import ProctoringGate from '$lib/components/ProctoringGate.svelte';
	import type {
		MultiScreenStatus,
		ProctoringEvent,
		ProctoringTelemetry,
		TerminationReason
	} from '$lib/schemas/proctoring';
	import type { GradedQuestionResult } from '$lib/server/quizService';
	import {
		createProctoringMonitor,
		detectMultiScreenStatus,
		exitDocumentFullscreen,
		isFullscreenActive,
		requestElementFullscreen
	} from '$lib/utils/proctoring';
	import type { ActionData, PageData } from './$types';

	interface Props {
		data: PageData;
		form: ActionData;
	}

	type SessionPhase = 'precheck' | 'active' | 'paused_violation' | 'terminated' | 'submitted';

	let { data, form }: Props = $props();

	let quizContainerEl = $state<HTMLDivElement | null>(null);
	let quizFormEl = $state<HTMLFormElement | null>(null);
	let terminationReason = $state<TerminationReason | null>(null);
	let terminationError = $state<string | null>(null);
	let sessionPhase = $state<SessionPhase>('precheck');
	let initialMultiScreenStatus = $state<MultiScreenStatus>('unknown');
	let multiScreenStatus = $state<MultiScreenStatus>('unknown');
	let isFullscreen = $state(false);
	let isTabVisible = $state(true);
	let isWindowFocused = $state(true);
	let gateError = $state<string | null>(null);
	let lastWarning = $state<string | null>(null);
	let events = $state<ProctoringEvent[]>([]);
	let allowCleanFullscreenExit = false;

	let msAnswers = $state<Record<number, string[]>>({});
	let gapAnswers = $state<Record<number, string[]>>({});

	const gradeResult = $derived(
		form && 'gradeResult' in form && form.gradeResult ? form.gradeResult : null
	);

	const formError = $derived(
		form && 'error' in form && typeof form.error === 'string' ? form.error : null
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

	const tabSwitchCount = $derived(events.filter((e) => e.type === 'tab_switch').length);
	const windowBlurCount = $derived(events.filter((e) => e.type === 'window_blur').length);
	const fullscreenExitCount = $derived(events.filter((e) => e.type === 'fullscreen_exit').length);

	const telemetryPayload = $derived<ProctoringTelemetry>({
		initialMultiScreenStatus,
		latestMultiScreenStatus: multiScreenStatus,
		tabSwitchCount,
		windowBlurCount,
		fullscreenExitCount,
		events,
		terminationReason
	});

	const serializedTelemetry = $derived(JSON.stringify(telemetryPayload));

	function appendEvent(event: ProctoringEvent) {
		if (events.length >= 500) return;
		events = [...events, event];
	}

	// Pre-flight display check while waiting to start.
	$effect(() => {
		if (sessionPhase !== 'precheck') return;

		const refreshEnvironment = () => {
			multiScreenStatus = detectMultiScreenStatus();
			isFullscreen = isFullscreenActive();
		};

		refreshEnvironment();

		const displayModeQuery = window.matchMedia?.('(display-mode: fullscreen)');

		const screenObj = window.screen as Screen & {
			addEventListener?: (type: string, listener: EventListener) => void;
			removeEventListener?: (type: string, listener: EventListener) => void;
		};

		window.addEventListener('resize', refreshEnvironment);
		window.addEventListener('focus', refreshEnvironment);
		screenObj.addEventListener?.('change', refreshEnvironment);
		document.addEventListener('fullscreenchange', refreshEnvironment);
		document.addEventListener('webkitfullscreenchange', refreshEnvironment);
		displayModeQuery?.addEventListener?.('change', refreshEnvironment);

		return () => {
			window.removeEventListener('resize', refreshEnvironment);
			window.removeEventListener('focus', refreshEnvironment);
			screenObj.removeEventListener?.('change', refreshEnvironment);
			document.removeEventListener('fullscreenchange', refreshEnvironment);
			document.removeEventListener('webkitfullscreenchange', refreshEnvironment);
			displayModeQuery?.removeEventListener?.('change', refreshEnvironment);
		};
	});

	// Active proctoring monitor during quiz session.
	$effect(() => {
		if (sessionPhase !== 'active' && sessionPhase !== 'paused_violation') return;

		return createProctoringMonitor({
			onFullscreenChange: (active) => {
				isFullscreen = active;
				if (!active && !allowCleanFullscreenExit && sessionPhase === 'active') {
					sessionPhase = 'paused_violation';
					lastWarning = 'Fullscreen mode was exited. Return to fullscreen to continue.';
				}
			},
			onMultiScreenChange: (status) => {
				multiScreenStatus = status;
				if (status === 'multi' && sessionPhase === 'active') {
					sessionPhase = 'paused_violation';
					lastWarning = 'Multiple screens detected. Disconnect extra displays to continue.';
				}
			},
			onVisibilityChange: (visible) => {
				isTabVisible = visible;
				if (!visible) {
					void terminateQuiz('tab_switch');
				}
			},
			onWindowFocusChange: (focused) => {
				isWindowFocused = focused;
			},
			onEvent: (event) => {
				if (allowCleanFullscreenExit && event.type === 'fullscreen_exit') return;
				appendEvent(event);
				if (event.type === 'window_blur') {
					lastWarning = 'Window focus loss detected and recorded with this attempt.';
				}
			}
		});
	});

	/**
	 * Ends the session immediately and auto-submits current answers with the termination reason.
	 */
	async function terminateQuiz(reason: TerminationReason) {
		if (sessionPhase !== 'active' && sessionPhase !== 'paused_violation') return;
		terminationReason = reason;
		terminationError = null;
		allowCleanFullscreenExit = true;
		sessionPhase = 'terminated';
		// Let the telemetry hidden input pick up the tab_switch event + reason before submitting.
		await tick();
		quizFormEl?.requestSubmit();
		await exitDocumentFullscreen();
	}

	async function startOrResumeQuiz() {
		gateError = null;
		const currentScreen = detectMultiScreenStatus();
		multiScreenStatus = currentScreen;

		if (currentScreen === 'multi') {
			gateError = 'Cannot enter quiz while multiple screens are active.';
			return;
		}

		const entered = await requestElementFullscreen(quizContainerEl);
		isFullscreen = isFullscreenActive();
		if (!entered) {
			gateError =
				'Fullscreen permission was denied or unavailable. Please allow fullscreen to continue.';
			return;
		}

		if (sessionPhase === 'precheck') {
			initialMultiScreenStatus = currentScreen;
			events = [];
			lastWarning = null;
			allowCleanFullscreenExit = false;
			terminationReason = null;
			terminationError = null;
		}

		isTabVisible = document.visibilityState !== 'hidden';
		isWindowFocused = document.hasFocus();
		sessionPhase = 'active';
	}

	function resetResponses() {
		msAnswers = {};
		gapAnswers = {};
	}

	function retakeQuiz() {
		resetResponses();
		events = [];
		lastWarning = null;
		gateError = null;
		allowCleanFullscreenExit = false;
		terminationReason = null;
		terminationError = null;
		multiScreenStatus = detectMultiScreenStatus();
		isFullscreen = isFullscreenActive();
		sessionPhase = 'precheck';
	}
</script>

<div class="quiz-session" bind:this={quizContainerEl}>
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

	{#if formError}
		<div class="alert alert-error" role="alert">{formError}</div>
	{/if}

	{#if sessionPhase === 'terminated'}
		<div class="alert alert-error" role="alert" data-testid="termination-notice">
			<strong>Quiz terminated:</strong> tab switch detected.
			{terminationError ?? 'Submitting your current answers…'}
		</div>
	{/if}

	{#if sessionPhase === 'submitted' && gradeResult}
		{#if gradeResult.proctoringSummary.terminationReason === 'tab_switch'}
			<div class="alert alert-error" role="alert" data-testid="termination-notice">
				<strong>Quiz terminated:</strong> tab switch detected. Your answers at that moment were
				submitted.
			</div>
		{/if}
		<div
			class="alert {gradeResult.score === gradeResult.totalQuestions ? 'alert-success' : 'alert-error'}"
			role="status"
		>
			<strong>Score: {gradeResult.score} / {gradeResult.totalQuestions}</strong>
			({Math.round((gradeResult.score / gradeResult.totalQuestions) * 100)}%)
		</div>

		<section class="card proctoring-summary" data-testid="proctoring-summary">
			<div class="summary-header">
				<h2>Session Integrity Report</h2>
				<button type="button" class="btn btn-secondary" onclick={retakeQuiz}>Retake Quiz</button>
			</div>
			<div class="summary-badges">
				<span class="badge">Display: {gradeResult.proctoringSummary.multiScreenStatus}</span>
				<span class="badge">
					Tab switches: {gradeResult.proctoringSummary.tabSwitchCount}
				</span>
				<span class="badge">
					Focus losses: {gradeResult.proctoringSummary.windowBlurCount}
				</span>
				<span class="badge">
					Fullscreen exits: {gradeResult.proctoringSummary.fullscreenExitCount}
				</span>
			</div>
		</section>
	{/if}

	{#if sessionPhase === 'precheck'}
		<ProctoringGate
			mode="precheck"
			{multiScreenStatus}
			{isFullscreen}
			errorMessage={gateError}
			onStart={startOrResumeQuiz}
		/>
	{:else if sessionPhase === 'paused_violation'}
		<ProctoringGate
			mode="paused"
			{multiScreenStatus}
			{isFullscreen}
			errorMessage={gateError}
			onStart={startOrResumeQuiz}
		/>
	{/if}

	{#if sessionPhase === 'active'}
		<div class="card status-bar" data-testid="proctoring-status-bar">
			<div class="status-badges">
				<span class="badge badge-success">Fullscreen Active</span>
				<span
					class="badge {multiScreenStatus === 'single'
						? 'badge-success'
						: multiScreenStatus === 'multi'
							? 'badge-error'
							: 'badge-warning'}"
				>
					Display: {multiScreenStatus}
				</span>
				<span class="badge {isTabVisible && isWindowFocused ? 'badge-success' : 'badge-warning'}">
					{isTabVisible && isWindowFocused ? 'Focused' : 'Focus Lost'}
				</span>
				<span class="badge" data-testid="live-tab-switch-count">
					Tab switches: {tabSwitchCount}
				</span>
				<span class="badge" data-testid="live-blur-count">
					Focus losses: {windowBlurCount}
				</span>
				<span class="badge" data-testid="live-fs-exit-count">
					Fullscreen exits: {fullscreenExitCount}
				</span>
			</div>
			{#if lastWarning}
				<p class="status-warning" role="status">{lastWarning}</p>
			{/if}
		</div>
	{/if}

	{#if sessionPhase === 'active' || sessionPhase === 'paused_violation' || sessionPhase === 'terminated' || (sessionPhase === 'submitted' && gradeResult)}
		<form
			method="POST"
			action="?/submit"
			bind:this={quizFormEl}
			hidden={sessionPhase === 'paused_violation' || sessionPhase === 'terminated'}
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') {
						allowCleanFullscreenExit = true;
						sessionPhase = 'submitted';
						await exitDocumentFullscreen();
					} else if (sessionPhase === 'terminated') {
						terminationError = 'Automatic submission failed. Please reload the page.';
					}
					await update({ reset: false });
				};
			}}
			class="questions-form"
		>
			<input type="hidden" name="proctoringTelemetry" value={serializedTelemetry} />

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

			{#if sessionPhase === 'active'}
				<div class="submit-bar">
					<button type="submit" class="btn btn-primary">Submit Answers</button>
					<button type="button" class="btn btn-secondary" onclick={resetResponses}>
						Clear Answers
					</button>
				</div>
			{/if}
		</form>
	{/if}
</div>

<style>
	.quiz-session:fullscreen,
	.quiz-session:-webkit-full-screen {
		background: var(--bg);
		color: var(--text);
		overflow-y: auto;
		padding: 2rem 1.5rem 4rem;
		width: 100%;
		height: 100%;
	}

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

	.status-bar {
		margin-bottom: 1rem;
		padding: 0.85rem 1rem;
	}

	.status-badges,
	.summary-badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.status-warning {
		margin: 0.6rem 0 0;
		font-size: 0.88rem;
		color: #854d0e;
		font-weight: 500;
	}

	.proctoring-summary {
		margin-bottom: 1.25rem;
	}

	.summary-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.75rem;
	}

	.summary-header h2 {
		margin: 0;
		font-size: 1.05rem;
	}

	.questions-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.questions-form[hidden] {
		display: none;
	}

	.submit-bar {
		display: flex;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}
</style>
