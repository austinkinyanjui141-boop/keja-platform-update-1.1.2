CREATE TABLE `host_subscriptions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`plan` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`started_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `host_subscriptions_user_idx` ON `host_subscriptions` (`user_id`);--> statement-breakpoint
CREATE INDEX `host_subscriptions_expiry_idx` ON `host_subscriptions` (`status`,`expires_at`);--> statement-breakpoint
CREATE TABLE `subscription_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`plan` text NOT NULL,
	`amount` integer NOT NULL,
	`transaction_code` text NOT NULL,
	`proof_key` text NOT NULL,
	`proof_content_type` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`rejection_reason` text,
	`submitted_at` integer NOT NULL,
	`reviewed_at` integer,
	`reviewed_by` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscription_payments_transaction_idx` ON `subscription_payments` (`transaction_code`);--> statement-breakpoint
CREATE INDEX `subscription_payments_status_idx` ON `subscription_payments` (`status`,`submitted_at`);--> statement-breakpoint
CREATE INDEX `subscription_payments_user_idx` ON `subscription_payments` (`user_id`,`submitted_at`);
