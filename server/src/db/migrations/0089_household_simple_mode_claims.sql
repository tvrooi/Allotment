-- Household simple mode and partner links (docs/superpowers/specs/2026-11-26-household-simple-mode-design.md).
-- Additive: a budget-wide "Household only" flag (null = never set), a household's sorting start date
-- and whether earlier payments were offered once, a per-payment "not shared" flag, the payments this
-- budget's person claimed for the other side's entries, and the entries they said were not theirs.
ALTER TABLE `budget_settings` ADD `household_only` integer CHECK (`household_only` IS NULL OR `household_only` IN (0, 1));
--> statement-breakpoint
ALTER TABLE `household_groups` ADD `sort_start_date` text;
--> statement-breakpoint
ALTER TABLE `household_groups` ADD `sort_earlier_offered` integer DEFAULT 0 NOT NULL CHECK (`sort_earlier_offered` IN (0, 1));
--> statement-breakpoint
ALTER TABLE `transactions` ADD `household_sort_dismissed` integer DEFAULT 0 NOT NULL CHECK (`household_sort_dismissed` IN (0, 1));
--> statement-breakpoint
CREATE TABLE `household_entry_claims` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`owner_event_id` text NOT NULL,
	`transaction_id` text NOT NULL,
	`claimed_at` text NOT NULL,
	`owner_amount` integer NOT NULL CHECK (`owner_amount` > 0),
	`owner_date` text NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `household_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `household_entry_claims_transaction_id_unique` ON `household_entry_claims` (`transaction_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `household_entry_claims_remote_unique` ON `household_entry_claims` (`group_id`, `owner_id`, `owner_event_id`);
--> statement-breakpoint
CREATE INDEX `household_entry_claims_group_idx` ON `household_entry_claims` (`group_id`);
--> statement-breakpoint
CREATE TABLE `household_claim_dismissals` (
	`group_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`owner_event_id` text NOT NULL,
	`dismissed_at` text NOT NULL,
	PRIMARY KEY(`group_id`, `owner_id`, `owner_event_id`),
	FOREIGN KEY (`group_id`) REFERENCES `household_groups`(`id`) ON UPDATE no action ON DELETE cascade
);
