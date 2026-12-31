ALTER TYPE "public"."leg_outcome" ADD VALUE 'HALF_WON' BEFORE 'LOST';--> statement-breakpoint
ALTER TYPE "public"."leg_outcome" ADD VALUE 'HALF_LOST' BEFORE 'PUSH';--> statement-breakpoint
ALTER TABLE "leg_analyses" ADD COLUMN "p_half_win" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "leg_analyses" ADD COLUMN "p_half_loss" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "prediction_log" ADD COLUMN "p_half_win" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "prediction_log" ADD COLUMN "p_push" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "prediction_log" ADD COLUMN "p_half_loss" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "prediction_log" ADD COLUMN "p_loss" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD COLUMN "p_half_win" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD COLUMN "p_push" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD COLUMN "p_half_loss" numeric(6, 5);--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD COLUMN "p_loss" numeric(6, 5);