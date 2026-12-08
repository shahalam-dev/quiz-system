<script lang="ts">
	import type { UserProfile } from '$lib/server/profileService';
	import type { QuizSummary } from '$lib/server/quizService';
	import type { SettingsTab } from '$lib/state/settingsContext';
	import SettingsPanels from './SettingsPanels.svelte';

	interface Props {
		open: boolean;
		activeTab: SettingsTab;
		profile: UserProfile | null;
		quizzes: QuizSummary[];
	}

	let {
		open = $bindable(false),
		activeTab = $bindable<SettingsTab>('profile'),
		profile,
		quizzes
	}: Props = $props();

	function handleKeydown(event: KeyboardEvent) {
		if (open && event.key === 'Escape') {
			open = false;
		}
	}

	function closeModal() {
		open = false;
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="modal-backdrop" onclick={closeModal}>
		<div
			class="modal-dialog card"
			role="dialog"
			aria-modal="true"
			aria-labelledby="settings-modal-title"
			tabindex="-1"
			onclick={(e) => e.stopPropagation()}
		>
			<div class="modal-header">
				<h2 id="settings-modal-title">Settings</h2>
				<button
					type="button"
					class="btn btn-secondary close-btn"
					aria-label="Close settings"
					onclick={closeModal}
				>
					&times;
				</button>
			</div>

			<SettingsPanels {profile} {quizzes} bind:activeTab onClose={closeModal} />
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		z-index: 50;
		background: rgba(15, 23, 42, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.25rem;
	}

	.modal-dialog {
		width: 100%;
		max-width: 640px;
		max-height: 90vh;
		overflow-y: auto;
		box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
	}

	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 0.9rem;
	}

	.modal-header h2 {
		margin: 0;
		font-size: 1.25rem;
	}

	.close-btn {
		padding: 0.25rem 0.65rem;
		font-size: 1.2rem;
		line-height: 1;
	}
</style>
