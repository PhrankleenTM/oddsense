import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { guestSessions, users } from "./auth";
import {
  analysisStatus,
  bookmakerId,
  cutMode,
  gradeEnum,
  legStatus,
  matchMethod,
  slipSource,
  verdictEnum,
} from "./enums";
import { fixtures } from "./football";

export const slips = pgTable(
  "slips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    guest_session_id: uuid("guest_session_id").references(() => guestSessions.id, { onDelete: "cascade" }),
    bookmaker: bookmakerId("bookmaker"),
    source: slipSource("source").notNull(),
    booking_code: text("booking_code"),
    code_hash: text("code_hash"),
    total_odds: numeric("total_odds", { precision: 14, scale: 3 }),
    leg_count: integer("leg_count").notNull().default(0),
    expires_at: timestamp("expires_at", { withTimezone: true }),
    fetched_at: timestamp("fetched_at", { withTimezone: true }),
    title: text("title"),
    deleted_at: timestamp("deleted_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("slips_user").on(t.user_id, t.created_at),
    index("slips_code").on(t.code_hash),
  ],
);

export const slipLegs = pgTable(
  "slip_legs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slip_id: uuid("slip_id")
      .notNull()
      .references(() => slips.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    external_event_id: text("external_event_id"),
    sport: text("sport").notNull().default("football"),
    league_raw: text("league_raw"),
    country_raw: text("country_raw"),
    home_raw: text("home_raw").notNull(),
    away_raw: text("away_raw").notNull(),
    kickoff_at: timestamp("kickoff_at", { withTimezone: true }),
    market_key: text("market_key"),
    market_label_raw: text("market_label_raw").notNull(),
    specifier: text("specifier"),
    pick_key: text("pick_key"),
    pick_label_raw: text("pick_label_raw").notNull(),
    odds: numeric("odds", { precision: 10, scale: 3 }).notNull(),
    status: legStatus("status").notNull().default("UNKNOWN"),
    result_home: integer("result_home"),
    result_away: integer("result_away"),
    fixture_id: uuid("fixture_id").references(() => fixtures.id),
    match_confidence: numeric("match_confidence", { precision: 4, scale: 3 }),
    match_method: matchMethod("match_method").notNull().default("none"),
    match_swapped: boolean("match_swapped").notNull().default(false),
    analysable: boolean("analysable").notNull().default(false),
    unanalysable_reason: text("unanalysable_reason"),
    raw: jsonb("raw"),
  },
  (t) => [
    unique("slip_legs_position").on(t.slip_id, t.position),
    index("slip_legs_slip").on(t.slip_id),
    index("slip_legs_fixture").on(t.fixture_id),
  ],
);

export const analyses = pgTable(
  "analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slip_id: uuid("slip_id")
      .notNull()
      .references(() => slips.id, { onDelete: "cascade" }),
    user_id: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    guest_session_id: uuid("guest_session_id").references(() => guestSessions.id, { onDelete: "cascade" }),
    status: analysisStatus("status").notNull().default("queued"),
    model_version: text("model_version").notNull(),
    progress: integer("progress").notNull().default(0),
    error_code: text("error_code"),
    error_message: text("error_message"),
    joint_probability: numeric("joint_probability", { precision: 12, scale: 10 }),
    total_odds: numeric("total_odds", { precision: 14, scale: 3 }),
    expected_legs_lost: numeric("expected_legs_lost", { precision: 6, scale: 3 }),
    value_edge: numeric("value_edge", { precision: 10, scale: 4 }),
    fixture_cache_hits: integer("fixture_cache_hits").notNull().default(0),
    provider_calls: integer("provider_calls").notNull().default(0),
    cost_kobo: integer("cost_kobo").notNull().default(0),
    started_at: timestamp("started_at", { withTimezone: true }),
    completed_at: timestamp("completed_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("analyses_user").on(t.user_id, t.created_at),
    index("analyses_slip").on(t.slip_id),
  ],
);

export const analysisEvents = pgTable(
  "analysis_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    analysis_id: uuid("analysis_id")
      .notNull()
      .references(() => analyses.id, { onDelete: "cascade" }),
    step: text("step").notNull(),
    message: text("message").notNull(),
    pct: integer("pct").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("analysis_events_a").on(t.analysis_id, t.id)],
);

export const fixtureAnalyses = pgTable(
  "fixture_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fixture_id: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    model_version: text("model_version").notNull(),
    input_hash: text("input_hash").notNull(),
    lambda_home: numeric("lambda_home", { precision: 7, scale: 4 }).notNull(),
    lambda_away: numeric("lambda_away", { precision: 7, scale: 4 }).notNull(),
    rho: numeric("rho", { precision: 6, scale: 4 }).notNull(),
    scoreline_matrix: jsonb("scoreline_matrix").notNull(),
    prob_1x2: jsonb("prob_1x2").notNull(),
    market_probs: jsonb("market_probs").notNull(),
    h2h_summary: jsonb("h2h_summary"),
    form_summary: jsonb("form_summary"),
    grade: gradeEnum("grade").notNull(),
    data_quality: jsonb("data_quality").notNull(),
    computed_at: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
    expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    unique("fixture_analyses_unique").on(t.fixture_id, t.model_version, t.input_hash),
    index("fixture_analyses_lookup").on(t.fixture_id, t.model_version, t.computed_at),
  ],
);

export const legAnalyses = pgTable(
  "leg_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    analysis_id: uuid("analysis_id")
      .notNull()
      .references(() => analyses.id, { onDelete: "cascade" }),
    slip_leg_id: uuid("slip_leg_id")
      .notNull()
      .references(() => slipLegs.id, { onDelete: "cascade" }),
    fixture_analysis_id: uuid("fixture_analysis_id").references(() => fixtureAnalyses.id),
    p_model: numeric("p_model", { precision: 6, scale: 5 }),
    p_market: numeric("p_market", { precision: 6, scale: 5 }),
    p_blend: numeric("p_blend", { precision: 6, scale: 5 }),
    p_win: numeric("p_win", { precision: 6, scale: 5 }),
    p_half_win: numeric("p_half_win", { precision: 6, scale: 5 }),
    p_push: numeric("p_push", { precision: 6, scale: 5 }),
    p_half_loss: numeric("p_half_loss", { precision: 6, scale: 5 }),
    p_loss: numeric("p_loss", { precision: 6, scale: 5 }),
    llm_adjustment: numeric("llm_adjustment", { precision: 5, scale: 4 }).notNull().default("0"),
    p_final: numeric("p_final", { precision: 6, scale: 5 }),
    fair_odds: numeric("fair_odds", { precision: 10, scale: 3 }),
    value_edge: numeric("value_edge", { precision: 8, scale: 4 }),
    grade: gradeEnum("grade"),
    verdict: verdictEnum("verdict").notNull().default("NA"),
    reason: text("reason"),
    risk_flags: text("risk_flags").array().notNull().default([]),
    evidence: jsonb("evidence"),
  },
  (t) => [
    unique("leg_analyses_unique").on(t.analysis_id, t.slip_leg_id),
    index("leg_analyses_analysis").on(t.analysis_id),
  ],
);

export const llmRuns = pgTable(
  "llm_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    analysis_id: uuid("analysis_id").references(() => analyses.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(),
    model: text("model").notNull(),
    prompt_version: text("prompt_version").notNull(),
    input_tokens: integer("input_tokens"),
    output_tokens: integer("output_tokens"),
    cost_kobo: integer("cost_kobo"),
    latency_ms: integer("latency_ms"),
    input: jsonb("input"),
    output: jsonb("output"),
    valid: boolean("valid").notNull(),
    error: text("error"),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("llm_runs_analysis").on(t.analysis_id)],
);

export const cuts = pgTable(
  "cuts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    analysis_id: uuid("analysis_id")
      .notNull()
      .references(() => analyses.id, { onDelete: "cascade" }),
    user_id: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    guest_session_id: uuid("guest_session_id").references(() => guestSessions.id, { onDelete: "cascade" }),
    mode: cutMode("mode").notNull(),
    target_min: numeric("target_min", { precision: 14, scale: 3 }).notNull(),
    target_max: numeric("target_max", { precision: 14, scale: 3 }),
    min_legs: integer("min_legs"),
    max_legs: integer("max_legs"),
    locked_leg_ids: uuid("locked_leg_ids").array().notNull().default([]),
    excluded_leg_ids: uuid("excluded_leg_ids").array().notNull().default([]),
    unanalysable_policy: text("unanalysable_policy").notNull().default("exclude"),
    kept_leg_ids: uuid("kept_leg_ids").array(),
    total_odds: numeric("total_odds", { precision: 14, scale: 3 }).notNull(),
    joint_probability: numeric("joint_probability", { precision: 12, scale: 10 }).notNull(),
    original_joint_probability: numeric("original_joint_probability", { precision: 12, scale: 10 }).notNull(),
    lift: numeric("lift", { precision: 12, scale: 4 }).notNull(),
    reached_target: boolean("reached_target").notNull(),
    exported_code: text("exported_code"),
    exported_bookmaker: bookmakerId("exported_bookmaker"),
    exported_at: timestamp("exported_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("cuts_analysis").on(t.analysis_id),
    index("cuts_user").on(t.user_id, t.created_at),
  ],
);

export const shares = pgTable("shares", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  user_id: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  cut_id: uuid("cut_id").references(() => cuts.id, { onDelete: "cascade" }),
  analysis_id: uuid("analysis_id").references(() => analyses.id, { onDelete: "cascade" }),
  show_booking_code: boolean("show_booking_code").notNull().default(false),
  view_count: integer("view_count").notNull().default(0),
  revoked_at: timestamp("revoked_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
