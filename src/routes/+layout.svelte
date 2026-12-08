<script lang="ts">
	import { setContext, type Snippet } from 'svelte';
	import '../app.css';
	import SettingsModal from '$lib/components/SettingsModal.svelte';
	import {
		SETTINGS_CONTEXT_KEY,
		type SettingsContext,
		type SettingsTab
	} from '$lib/state/settingsContext';
	import type { LayoutData } from './$types';

	interface Props {
		data: LayoutData;
		children: Snippet;
	}

	let { data, children }: Props = $props();

	let settingsOpen = $state(false);
	let settingsTab = $state<SettingsTab>('profile');

	function openSettings(tab: SettingsTab = 'profile') {
		settingsTab = tab;
		settingsOpen = true;
	}

	setContext<SettingsContext>(SETTINGS_CONTEXT_KEY, { openSettings });
</script>

<header class="topbar">
	<div class="topbar-inner">
		<a class="brand" href="/">Quiz Platform</a>
		<nav class="nav-right">
			<a href="/">All Quizzes</a>
			<span class="profile-pill" title={data.profile?.role ?? 'Learner profile'}>
				{data.profile ? data.profile.displayName : 'Guest'}
			</span>
			<button
				type="button"
				class="gear-btn"
				aria-label="Settings"
				title="Settings"
				onclick={() => openSettings('profile')}
			>
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="12" cy="12" r="3" />
					<path
						d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
					/>
				</svg>
			</button>
		</nav>
	</div>
</header>

<main class="container">
	{@render children()}
</main>

<SettingsModal
	bind:open={settingsOpen}
	bind:activeTab={settingsTab}
	profile={data.profile}
	quizzes={data.quizzes}
/>

<style>
	.nav-right {
		display: flex;
		align-items: center;
		gap: 0.85rem;
	}

	.profile-pill {
		padding: 0.2rem 0.6rem;
		border-radius: 999px;
		background: var(--surface-subtle);
		color: var(--text-muted);
		font-size: 0.82rem;
		font-weight: 600;
	}

	.gear-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		border-radius: 8px;
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
	}

	.gear-btn:hover {
		background: var(--surface-subtle);
	}
</style>
