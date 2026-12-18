CREATE TYPE "public"."alias_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."analysis_status" AS ENUM('queued', 'running', 'complete', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."bookmaker_id" AS ENUM('sportybet', 'bet9ja', 'betking');--> statement-breakpoint
CREATE TYPE "public"."cut_mode" AS ENUM('SAFEST', 'BALANCED', 'VALUE');--> statement-breakpoint
CREATE TYPE "public"."grade" AS ENUM('A', 'B', 'C');--> statement-breakpoint
CREATE TYPE "public"."leg_outcome" AS ENUM('PENDING', 'WON', 'LOST', 'PUSH', 'VOID');--> statement-breakpoint
CREATE TYPE "public"."leg_status" AS ENUM('UPCOMING', 'LIVE', 'FINISHED', 'VOID', 'UNKNOWN');--> statement-breakpoint
CREATE TYPE "public"."match_method" AS ENUM('alias', 'exact', 'fuzzy', 'manual', 'none');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'success', 'failed', 'abandoned', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."slip_source" AS ENUM('code', 'manual', 'screenshot', 'merge');--> statement-breakpoint
CREATE TYPE "public"."sub_status" AS ENUM('active', 'past_due', 'canceled', 'expired');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TYPE "public"."verdict" AS ENUM('KEEP', 'MAYBE', 'CUT', 'NA');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_provider" UNIQUE("provider_id","account_id")
);
--> statement-breakpoint
CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"key_prefix" text NOT NULL,
	"key_hash" text NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_keys_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "guest_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cookie_id" text NOT NULL,
	"ip_hash" text NOT NULL,
	"analyses_used" integer DEFAULT 0 NOT NULL,
	"age_confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_sessions_cookie_id_unique" UNIQUE("cookie_id")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text,
	"email" text,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"phone" text,
	"phone_verified_at" timestamp with time zone,
	"age_confirmed_at" timestamp with time zone,
	"tz" text DEFAULT 'Africa/Lagos' NOT NULL,
	"daily_analysis_limit" integer,
	"cooloff_until" timestamp with time zone,
	"suspended_at" timestamp with time zone,
	"suspended_reason" text,
	"referral_code" text,
	"referred_by" uuid,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_phone_unique" UNIQUE("phone"),
	CONSTRAINT "users_referral_code_unique" UNIQUE("referral_code")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixture_injuries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"player_name" text NOT NULL,
	"status" text NOT NULL,
	"reason" text,
	"is_key_player" boolean,
	"snapshot_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixture_odds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"market_key" text NOT NULL,
	"odds_median" numeric(10, 3) NOT NULL,
	"odds_best" numeric(10, 3),
	"bookmaker_count" integer NOT NULL,
	"snapshot_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fixture_odds_unique" UNIQUE("fixture_id","market_key")
);
--> statement-breakpoint
CREATE TABLE "fixtures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" text NOT NULL,
	"league_id" uuid NOT NULL,
	"season" integer,
	"round" text,
	"kickoff_at" timestamp with time zone NOT NULL,
	"home_team_id" uuid NOT NULL,
	"away_team_id" uuid NOT NULL,
	"venue_neutral" boolean DEFAULT false NOT NULL,
	"status" text NOT NULL,
	"home_goals" integer,
	"away_goals" integer,
	"ht_home_goals" integer,
	"ht_away_goals" integer,
	"last_synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fixtures_provider_id_unique" UNIQUE("provider_id")
);
--> statement-breakpoint
CREATE TABLE "h2h_cache" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_a_id" uuid NOT NULL,
	"team_b_id" uuid NOT NULL,
	"meetings" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "h2h_cache_unique" UNIQUE("team_a_id","team_b_id")
);
--> statement-breakpoint
CREATE TABLE "leagues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" text NOT NULL,
	"name" text NOT NULL,
	"country" text,
	"type" text NOT NULL,
	"tier" integer,
	"enabled" boolean DEFAULT false NOT NULL,
	"analysis_mode" text DEFAULT 'full' NOT NULL,
	"strength_prior" numeric(6, 3) DEFAULT '0' NOT NULL,
	CONSTRAINT "leagues_provider_id_unique" UNIQUE("provider_id")
);
--> statement-breakpoint
CREATE TABLE "model_versions" (
	"version" text PRIMARY KEY NOT NULL,
	"config" jsonb NOT NULL,
	"backtest" jsonb,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "team_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"team_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"normalised_alias" text NOT NULL,
	"source" text NOT NULL,
	"status" "alias_status" DEFAULT 'pending' NOT NULL,
	"created_by" uuid,
	"reviewed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_aliases_unique" UNIQUE("team_id","normalised_alias")
);
--> statement-breakpoint
CREATE TABLE "team_ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"league_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"attack" numeric(8, 5) NOT NULL,
	"defence" numeric(8, 5) NOT NULL,
	"matches_used" integer NOT NULL,
	"league_mu" numeric(8, 5) NOT NULL,
	"league_home_adv" numeric(8, 5) NOT NULL,
	"league_rho" numeric(8, 5) NOT NULL,
	"model_version" text NOT NULL,
	"fitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_ratings_unique" UNIQUE("league_id","team_id","model_version")
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider_id" text NOT NULL,
	"name" text NOT NULL,
	"short_name" text,
	"country" text,
	"is_national" boolean DEFAULT false NOT NULL,
	"is_youth" boolean DEFAULT false NOT NULL,
	"is_women" boolean DEFAULT false NOT NULL,
	"is_reserve" boolean DEFAULT false NOT NULL,
	"normalised_name" text NOT NULL,
	"logo_url" text,
	CONSTRAINT "teams_provider_id_unique" UNIQUE("provider_id")
);
--> statement-breakpoint
CREATE TABLE "analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slip_id" uuid NOT NULL,
	"user_id" uuid,
	"guest_session_id" uuid,
	"status" "analysis_status" DEFAULT 'queued' NOT NULL,
	"model_version" text NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"error_code" text,
	"error_message" text,
	"joint_probability" numeric(12, 10),
	"total_odds" numeric(14, 3),
	"expected_legs_lost" numeric(6, 3),
	"value_edge" numeric(10, 4),
	"fixture_cache_hits" integer DEFAULT 0 NOT NULL,
	"provider_calls" integer DEFAULT 0 NOT NULL,
	"cost_kobo" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analysis_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"analysis_id" uuid NOT NULL,
	"step" text NOT NULL,
	"message" text NOT NULL,
	"pct" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cuts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_id" uuid NOT NULL,
	"user_id" uuid,
	"guest_session_id" uuid,
	"mode" "cut_mode" NOT NULL,
	"target_min" numeric(14, 3) NOT NULL,
	"target_max" numeric(14, 3),
	"min_legs" integer,
	"max_legs" integer,
	"locked_leg_ids" uuid[] DEFAULT '{}' NOT NULL,
	"excluded_leg_ids" uuid[] DEFAULT '{}' NOT NULL,
	"unanalysable_policy" text DEFAULT 'exclude' NOT NULL,
	"kept_leg_ids" uuid[],
	"total_odds" numeric(14, 3) NOT NULL,
	"joint_probability" numeric(12, 10) NOT NULL,
	"original_joint_probability" numeric(12, 10) NOT NULL,
	"lift" numeric(12, 4) NOT NULL,
	"reached_target" boolean NOT NULL,
	"exported_code" text,
	"exported_bookmaker" "bookmaker_id",
	"exported_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fixture_analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"model_version" text NOT NULL,
	"input_hash" text NOT NULL,
	"lambda_home" numeric(7, 4) NOT NULL,
	"lambda_away" numeric(7, 4) NOT NULL,
	"rho" numeric(6, 4) NOT NULL,
	"scoreline_matrix" jsonb NOT NULL,
	"prob_1x2" jsonb NOT NULL,
	"market_probs" jsonb NOT NULL,
	"h2h_summary" jsonb,
	"form_summary" jsonb,
	"grade" "grade" NOT NULL,
	"data_quality" jsonb NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "fixture_analyses_unique" UNIQUE("fixture_id","model_version","input_hash")
);
--> statement-breakpoint
CREATE TABLE "leg_analyses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_id" uuid NOT NULL,
	"slip_leg_id" uuid NOT NULL,
	"fixture_analysis_id" uuid,
	"p_model" numeric(6, 5),
	"p_market" numeric(6, 5),
	"p_blend" numeric(6, 5),
	"p_win" numeric(6, 5),
	"p_push" numeric(6, 5),
	"p_loss" numeric(6, 5),
	"llm_adjustment" numeric(5, 4) DEFAULT '0' NOT NULL,
	"p_final" numeric(6, 5),
	"fair_odds" numeric(10, 3),
	"value_edge" numeric(8, 4),
	"grade" "grade",
	"verdict" "verdict" DEFAULT 'NA' NOT NULL,
	"reason" text,
	"risk_flags" text[] DEFAULT '{}' NOT NULL,
	"evidence" jsonb,
	CONSTRAINT "leg_analyses_unique" UNIQUE("analysis_id","slip_leg_id")
);
--> statement-breakpoint
CREATE TABLE "llm_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_id" uuid,
	"purpose" text NOT NULL,
	"model" text NOT NULL,
	"prompt_version" text NOT NULL,
	"input_tokens" integer,
	"output_tokens" integer,
	"cost_kobo" integer,
	"latency_ms" integer,
	"input" jsonb,
	"output" jsonb,
	"valid" boolean NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"user_id" uuid NOT NULL,
	"cut_id" uuid,
	"analysis_id" uuid,
	"show_booking_code" boolean DEFAULT false NOT NULL,
	"view_count" integer DEFAULT 0 NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shares_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "slip_legs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slip_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"external_event_id" text,
	"sport" text DEFAULT 'football' NOT NULL,
	"league_raw" text,
	"country_raw" text,
	"home_raw" text NOT NULL,
	"away_raw" text NOT NULL,
	"kickoff_at" timestamp with time zone,
	"market_key" text,
	"market_label_raw" text NOT NULL,
	"specifier" text,
	"pick_key" text,
	"pick_label_raw" text NOT NULL,
	"odds" numeric(10, 3) NOT NULL,
	"status" "leg_status" DEFAULT 'UNKNOWN' NOT NULL,
	"result_home" integer,
	"result_away" integer,
	"fixture_id" uuid,
	"match_confidence" numeric(4, 3),
	"match_method" "match_method" DEFAULT 'none' NOT NULL,
	"match_swapped" boolean DEFAULT false NOT NULL,
	"analysable" boolean DEFAULT false NOT NULL,
	"unanalysable_reason" text,
	"raw" jsonb,
	CONSTRAINT "slip_legs_position" UNIQUE("slip_id","position")
);
--> statement-breakpoint
CREATE TABLE "slips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"guest_session_id" uuid,
	"bookmaker" "bookmaker_id",
	"source" "slip_source" NOT NULL,
	"booking_code" text,
	"code_hash" text,
	"total_odds" numeric(14, 3),
	"leg_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"fetched_at" timestamp with time zone,
	"title" text,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prediction_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"market_key" text NOT NULL,
	"pick_key" text NOT NULL,
	"model_version" text NOT NULL,
	"p_model" numeric(6, 5),
	"p_market" numeric(6, 5),
	"p_final" numeric(6, 5) NOT NULL,
	"grade" "grade" NOT NULL,
	"verdict" "verdict" NOT NULL,
	"predicted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kickoff_at" timestamp with time zone NOT NULL,
	"outcome" "leg_outcome" DEFAULT 'PENDING' NOT NULL,
	"settled_at" timestamp with time zone,
	CONSTRAINT "prediction_log_unique" UNIQUE("fixture_id","market_key","pick_key","model_version","predicted_at")
);
--> statement-breakpoint
CREATE TABLE "track_record_daily" (
	"day" date PRIMARY KEY NOT NULL,
	"settled" integer NOT NULL,
	"brier" numeric(8, 6),
	"log_loss" numeric(8, 6),
	"calibration" jsonb NOT NULL,
	"by_verdict" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracked_legs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tracked_slip_id" uuid NOT NULL,
	"slip_leg_id" uuid,
	"fixture_id" uuid,
	"home_name" text NOT NULL,
	"away_name" text NOT NULL,
	"kickoff_at" timestamp with time zone,
	"market_key" text,
	"pick_key" text,
	"pick_label" text NOT NULL,
	"odds" numeric(10, 3) NOT NULL,
	"p_final" numeric(6, 5),
	"outcome" "leg_outcome" DEFAULT 'PENDING' NOT NULL,
	"settled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "tracked_slips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"cut_id" uuid,
	"slip_id" uuid,
	"label" text,
	"total_odds" numeric(14, 3) NOT NULL,
	"joint_probability_at_save" numeric(12, 10) NOT NULL,
	"stake_kobo" integer,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"settled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "credit_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"analyses" integer NOT NULL,
	"reason" text NOT NULL,
	"granted_by" uuid,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_code" text NOT NULL,
	"subscription_id" uuid,
	"amount_kobo" integer NOT NULL,
	"currency" text DEFAULT 'NGN' NOT NULL,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"provider" text DEFAULT 'paystack' NOT NULL,
	"reference" text NOT NULL,
	"provider_txn_id" text,
	"channel" text,
	"paid_at" timestamp with time zone,
	"raw" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"price_kobo" integer NOT NULL,
	"interval" text,
	"recurring" boolean DEFAULT false NOT NULL,
	"paystack_plan_code" text,
	"entitlements" jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promo_codes" (
	"code" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"value" integer NOT NULL,
	"max_redemptions" integer,
	"redeemed" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "promo_redemptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "promo_redemptions_unique" UNIQUE("code","user_id")
);
--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_code" text NOT NULL,
	"status" "sub_status" NOT NULL,
	"current_period_start" timestamp with time zone NOT NULL,
	"current_period_end" timestamp with time zone NOT NULL,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"paystack_subscription_code" text,
	"paystack_customer_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usage_ledger" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"guest_session_id" uuid,
	"action" text NOT NULL,
	"units" integer DEFAULT 1 NOT NULL,
	"analysis_id" uuid,
	"day_lagos" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"processed_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_events_unique" UNIQUE("provider","event_id")
);
--> statement-breakpoint
CREATE TABLE "alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tracked_slip_id" uuid,
	"type" text NOT NULL,
	"channel" text NOT NULL,
	"payload" jsonb NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"target_type" text,
	"target_id" text,
	"before" jsonb,
	"after" jsonb,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bookmaker_health" (
	"bookmaker" "bookmaker_id" PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"circuit_state" text DEFAULT 'closed' NOT NULL,
	"last_success_at" timestamp with time zone,
	"last_error_at" timestamp with time zone,
	"last_error" text,
	"success_24h" integer DEFAULT 0 NOT NULL,
	"failure_24h" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feature_flags" (
	"key" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"rollout_percent" integer DEFAULT 100 NOT NULL,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "job_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job" text NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"stats" jsonb,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "rate_limit_events" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "rate_limit_events_unique" UNIQUE("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "unmapped_markets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bookmaker" "bookmaker_id" NOT NULL,
	"market_label_raw" text NOT NULL,
	"pick_label_raw" text,
	"seen_count" integer DEFAULT 1 NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unmapped_markets_unique" UNIQUE("bookmaker","market_label_raw")
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_injuries" ADD CONSTRAINT "fixture_injuries_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_injuries" ADD CONSTRAINT "fixture_injuries_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_odds" ADD CONSTRAINT "fixture_odds_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_team_id_teams_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_team_id_teams_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "h2h_cache" ADD CONSTRAINT "h2h_cache_team_a_id_teams_id_fk" FOREIGN KEY ("team_a_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "h2h_cache" ADD CONSTRAINT "h2h_cache_team_b_id_teams_id_fk" FOREIGN KEY ("team_b_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_aliases" ADD CONSTRAINT "team_aliases_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_ratings" ADD CONSTRAINT "team_ratings_league_id_leagues_id_fk" FOREIGN KEY ("league_id") REFERENCES "public"."leagues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_ratings" ADD CONSTRAINT "team_ratings_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_slip_id_slips_id_fk" FOREIGN KEY ("slip_id") REFERENCES "public"."slips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyses" ADD CONSTRAINT "analyses_guest_session_id_guest_sessions_id_fk" FOREIGN KEY ("guest_session_id") REFERENCES "public"."guest_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_events" ADD CONSTRAINT "analysis_events_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuts" ADD CONSTRAINT "cuts_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuts" ADD CONSTRAINT "cuts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuts" ADD CONSTRAINT "cuts_guest_session_id_guest_sessions_id_fk" FOREIGN KEY ("guest_session_id") REFERENCES "public"."guest_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_analyses" ADD CONSTRAINT "fixture_analyses_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leg_analyses" ADD CONSTRAINT "leg_analyses_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leg_analyses" ADD CONSTRAINT "leg_analyses_slip_leg_id_slip_legs_id_fk" FOREIGN KEY ("slip_leg_id") REFERENCES "public"."slip_legs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leg_analyses" ADD CONSTRAINT "leg_analyses_fixture_analysis_id_fixture_analyses_id_fk" FOREIGN KEY ("fixture_analysis_id") REFERENCES "public"."fixture_analyses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "llm_runs" ADD CONSTRAINT "llm_runs_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_cut_id_cuts_id_fk" FOREIGN KEY ("cut_id") REFERENCES "public"."cuts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shares" ADD CONSTRAINT "shares_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slip_legs" ADD CONSTRAINT "slip_legs_slip_id_slips_id_fk" FOREIGN KEY ("slip_id") REFERENCES "public"."slips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slip_legs" ADD CONSTRAINT "slip_legs_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slips" ADD CONSTRAINT "slips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slips" ADD CONSTRAINT "slips_guest_session_id_guest_sessions_id_fk" FOREIGN KEY ("guest_session_id") REFERENCES "public"."guest_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prediction_log" ADD CONSTRAINT "prediction_log_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD CONSTRAINT "tracked_legs_tracked_slip_id_tracked_slips_id_fk" FOREIGN KEY ("tracked_slip_id") REFERENCES "public"."tracked_slips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD CONSTRAINT "tracked_legs_slip_leg_id_slip_legs_id_fk" FOREIGN KEY ("slip_leg_id") REFERENCES "public"."slip_legs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_legs" ADD CONSTRAINT "tracked_legs_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_slips" ADD CONSTRAINT "tracked_slips_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_slips" ADD CONSTRAINT "tracked_slips_cut_id_cuts_id_fk" FOREIGN KEY ("cut_id") REFERENCES "public"."cuts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tracked_slips" ADD CONSTRAINT "tracked_slips_slip_id_slips_id_fk" FOREIGN KEY ("slip_id") REFERENCES "public"."slips"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_grants" ADD CONSTRAINT "credit_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_grants" ADD CONSTRAINT "credit_grants_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_plan_code_plans_code_fk" FOREIGN KEY ("plan_code") REFERENCES "public"."plans"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_code_promo_codes_code_fk" FOREIGN KEY ("code") REFERENCES "public"."promo_codes"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "promo_redemptions" ADD CONSTRAINT "promo_redemptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_code_plans_code_fk" FOREIGN KEY ("plan_code") REFERENCES "public"."plans"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_ledger" ADD CONSTRAINT "usage_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_ledger" ADD CONSTRAINT "usage_ledger_guest_session_id_guest_sessions_id_fk" FOREIGN KEY ("guest_session_id") REFERENCES "public"."guest_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_ledger" ADD CONSTRAINT "usage_ledger_analysis_id_analyses_id_fk" FOREIGN KEY ("analysis_id") REFERENCES "public"."analyses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_tracked_slip_id_tracked_slips_id_fk" FOREIGN KEY ("tracked_slip_id") REFERENCES "public"."tracked_slips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "api_keys_user" ON "api_keys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "users_role" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "verifications_identifier" ON "verifications" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "fixture_injuries_fixture" ON "fixture_injuries" USING btree ("fixture_id");--> statement-breakpoint
CREATE INDEX "fixtures_kickoff" ON "fixtures" USING btree ("kickoff_at");--> statement-breakpoint
CREATE INDEX "fixtures_teams" ON "fixtures" USING btree ("home_team_id","away_team_id");--> statement-breakpoint
CREATE INDEX "fixtures_league_kickoff" ON "fixtures" USING btree ("league_id","kickoff_at");--> statement-breakpoint
CREATE INDEX "team_ratings_latest" ON "team_ratings" USING btree ("team_id","fitted_at");--> statement-breakpoint
CREATE INDEX "analyses_user" ON "analyses" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "analyses_slip" ON "analyses" USING btree ("slip_id");--> statement-breakpoint
CREATE INDEX "analysis_events_a" ON "analysis_events" USING btree ("analysis_id","id");--> statement-breakpoint
CREATE INDEX "cuts_analysis" ON "cuts" USING btree ("analysis_id");--> statement-breakpoint
CREATE INDEX "cuts_user" ON "cuts" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "fixture_analyses_lookup" ON "fixture_analyses" USING btree ("fixture_id","model_version","computed_at");--> statement-breakpoint
CREATE INDEX "leg_analyses_analysis" ON "leg_analyses" USING btree ("analysis_id");--> statement-breakpoint
CREATE INDEX "llm_runs_analysis" ON "llm_runs" USING btree ("analysis_id");--> statement-breakpoint
CREATE INDEX "slip_legs_slip" ON "slip_legs" USING btree ("slip_id");--> statement-breakpoint
CREATE INDEX "slip_legs_fixture" ON "slip_legs" USING btree ("fixture_id");--> statement-breakpoint
CREATE INDEX "slips_user" ON "slips" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "slips_code" ON "slips" USING btree ("code_hash");--> statement-breakpoint
CREATE INDEX "prediction_log_pending" ON "prediction_log" USING btree ("outcome");--> statement-breakpoint
CREATE INDEX "prediction_log_settled" ON "prediction_log" USING btree ("settled_at");--> statement-breakpoint
CREATE INDEX "tracked_legs_slip" ON "tracked_legs" USING btree ("tracked_slip_id");--> statement-breakpoint
CREATE INDEX "tracked_legs_pending" ON "tracked_legs" USING btree ("outcome");--> statement-breakpoint
CREATE INDEX "tracked_user" ON "tracked_slips" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "subs_user" ON "subscriptions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "usage_user_day" ON "usage_ledger" USING btree ("user_id","day_lagos","action");--> statement-breakpoint
CREATE INDEX "alerts_user" ON "alerts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_log_actor" ON "audit_log" USING btree ("actor_id");