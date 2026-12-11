CREATE TABLE `collector_state` (
	`source_name` text PRIMARY KEY NOT NULL,
	`cursor` text,
	`etag` text,
	`last_success_at` text,
	`last_attempt_at` text,
	`consecutive_failures` integer DEFAULT 0 NOT NULL,
	`circuit_state` text DEFAULT 'closed' NOT NULL,
	`next_attempt_at` text
);
--> statement-breakpoint
CREATE TABLE `entity_footprints` (
	`domain` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`record` text NOT NULL,
	`origin` text NOT NULL,
	`confidence` real NOT NULL,
	`cached_at` text NOT NULL,
	`expires_at` text
);
--> statement-breakpoint
CREATE TABLE `genui_cache` (
	`incident_id` text NOT NULL,
	`last_updated_at` text NOT NULL,
	`lens` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`incident_id`, `last_updated_at`, `lens`)
);
--> statement-breakpoint
CREATE TABLE `incidents` (
	`id` text PRIMARY KEY NOT NULL,
	`canonical_key` text NOT NULL,
	`title` text NOT NULL,
	`victim_name` text,
	`normalized_domain` text,
	`country` text,
	`sector` text,
	`incident_type` text NOT NULL,
	`verification_tier` text NOT NULL,
	`jurisdiction_tags` text NOT NULL,
	`relevance_score` integer NOT NULL,
	`relevance_reasons` text NOT NULL,
	`included` integer NOT NULL,
	`summary` text NOT NULL,
	`cves` text NOT NULL,
	`first_seen_at` text NOT NULL,
	`aware_at` text,
	`last_updated_at` text NOT NULL,
	`verified_facts` text NOT NULL,
	`claimed_facts` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `incidents_canonical_key_idx` ON `incidents` (`canonical_key`);--> statement-breakpoint
CREATE INDEX `incidents_domain_idx` ON `incidents` (`normalized_domain`);--> statement-breakpoint
CREATE INDEX `incidents_first_seen_idx` ON `incidents` (`first_seen_at`);--> statement-breakpoint
CREATE TABLE `ingestion_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` text NOT NULL,
	`source_name` text NOT NULL,
	`started_at` text NOT NULL,
	`duration_ms` integer NOT NULL,
	`http_status` integer,
	`status` text NOT NULL,
	`items_fetched` integer NOT NULL,
	`items_inserted` integer NOT NULL,
	`items_merged` integer NOT NULL,
	`error_code` text,
	`error_message` text
);
--> statement-breakpoint
CREATE INDEX `runs_source_idx` ON `ingestion_runs` (`source_name`,`started_at`);--> statement-breakpoint
CREATE TABLE `source_observations` (
	`id` text PRIMARY KEY NOT NULL,
	`incident_id` text NOT NULL,
	`source_name` text NOT NULL,
	`source_kind` text NOT NULL,
	`external_id` text NOT NULL,
	`url` text,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`published_at` text NOT NULL,
	`observed_at` text NOT NULL,
	`tier` text NOT NULL,
	`data_classes` text NOT NULL,
	FOREIGN KEY (`incident_id`) REFERENCES `incidents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `observations_source_external_idx` ON `source_observations` (`source_name`,`external_id`);--> statement-breakpoint
CREATE INDEX `observations_incident_idx` ON `source_observations` (`incident_id`);