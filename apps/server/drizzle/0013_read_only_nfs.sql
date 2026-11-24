ALTER TABLE `entries` ADD `read_only_nfs` integer DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE schema_state SET revision = 14 WHERE id = 1;
