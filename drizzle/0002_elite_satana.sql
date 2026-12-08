ALTER TABLE `attempts` ADD `multi_screen_status` text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE `attempts` ADD `fullscreen_exit_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `attempts` ADD `tab_switch_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `attempts` ADD `window_blur_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `attempts` ADD `proctoring_events` text;