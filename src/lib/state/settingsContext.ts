export const SETTINGS_CONTEXT_KEY = Symbol('settings-modal');

export type SettingsTab = 'profile' | 'loadQuiz';

export interface SettingsContext {
	openSettings: (tab?: SettingsTab) => void;
}
