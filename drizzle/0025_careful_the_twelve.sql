CREATE TABLE `writing_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`task` text NOT NULL,
	`topic_id` text NOT NULL,
	`prompt_text` text NOT NULL,
	`visual` text,
	`essay` text NOT NULL,
	`word_count` integer NOT NULL,
	`duration_sec` integer NOT NULL,
	`target` text DEFAULT '6' NOT NULL,
	`feedback` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
