CREATE TABLE "faircoin_bridge_reserves" (
	"_id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "faircoin_bridge_reserves_key_idx" ON "faircoin_bridge_reserves" USING btree ("key");