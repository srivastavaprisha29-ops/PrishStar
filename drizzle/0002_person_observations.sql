CREATE TABLE `person_observations` (
	`id` text PRIMARY KEY NOT NULL,
	`metric` text NOT NULL,
	`day` text NOT NULL,
	`label` text NOT NULL,
	`value` real,
	`unit` text NOT NULL,
	`note` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `person_observations_timeline` ON `person_observations` (`day`,`created`,`id`);--> statement-breakpoint
CREATE INDEX `person_observations_metric_timeline` ON `person_observations` (`metric`,`day`,`created`,`id`);