<script lang="ts">
	import SettingsPanels from '$lib/components/SettingsPanels.svelte';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
</script>

<div class="settings-page-header">
	<a href="/">&larr; Back to Quizzes</a>
	<h1>Settings</h1>
</div>

<div class="card">
	<SettingsPanels profile={data.profile} quizzes={data.quizzes} />
</div>

<style>
	.settings-page-header {
		margin-bottom: 1.25rem;
	}

	.settings-page-header h1 {
		margin: 0.5rem 0 0;
		font-size: 1.65rem;
	}
</style>
