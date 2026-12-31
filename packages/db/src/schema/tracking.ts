import {
  date,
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
import { users } from "./auth";
import { gradeEnum, legOutcome, verdictEnum } from "./enums";
import { fixtures } from "./football";
import { cuts, slipLegs, slips } from "./slips";

export const trackedSlips = pgTable(
  "tracked_slips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cut_id: uuid("cut_id").references(() => cuts.id, { onDelete: "set null" }),
    slip_id: uuid("slip_id").references(() => slips.id, { onDelete: "set null" }),
    label: text("label"),
    total_odds: numeric("total_odds", { precision: 14, scale: 3 }).notNull(),
    joint_probability_at_save: numeric("joint_probability_at_save", { precision: 12, scale: 10 }).notNull(),
    stake_kobo: integer("stake_kobo"),
    status: text("status").notNull().default("PENDING"),
    settled_at: timestamp("settled_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tracked_user").on(t.user_id, t.created_at)],
);

export const trackedLegs = pgTable(
  "tracked_legs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tracked_slip_id: uuid("tracked_slip_id")
      .notNull()
      .references(() => trackedSlips.id, { onDelete: "cascade" }),
    slip_leg_id: uuid("slip_leg_id").references(() => slipLegs.id, { onDelete: "set null" }),
    fixture_id: uuid("fixture_id").references(() => fixtures.id),
    home_name: text("home_name").notNull(),
    away_name: text("away_name").notNull(),
    kickoff_at: timestamp("kickoff_at", { withTimezone: true }),
    market_key: text("market_key"),
    pick_key: text("pick_key"),
    pick_label: text("pick_label").notNull(),
    odds: numeric("odds", { precision: 10, scale: 3 }).notNull(),
    p_final: numeric("p_final", { precision: 6, scale: 5 }),
    p_half_win: numeric("p_half_win", { precision: 6, scale: 5 }),
    p_push: numeric("p_push", { precision: 6, scale: 5 }),
    p_half_loss: numeric("p_half_loss", { precision: 6, scale: 5 }),
    p_loss: numeric("p_loss", { precision: 6, scale: 5 }),
    outcome: legOutcome("outcome").notNull().default("PENDING"),
    settled_at: timestamp("settled_at", { withTimezone: true }),
  },
  (t) => [
    index("tracked_legs_slip").on(t.tracked_slip_id),
    index("tracked_legs_pending").on(t.outcome),
  ],
);

export const predictionLog = pgTable(
  "prediction_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fixture_id: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id),
    market_key: text("market_key").notNull(),
    pick_key: text("pick_key").notNull(),
    model_version: text("model_version").notNull(),
    p_model: numeric("p_model", { precision: 6, scale: 5 }),
    p_market: numeric("p_market", { precision: 6, scale: 5 }),
    p_final: numeric("p_final", { precision: 6, scale: 5 }).notNull(),
    p_half_win: numeric("p_half_win", { precision: 6, scale: 5 }),
    p_push: numeric("p_push", { precision: 6, scale: 5 }),
    p_half_loss: numeric("p_half_loss", { precision: 6, scale: 5 }),
    p_loss: numeric("p_loss", { precision: 6, scale: 5 }),
    grade: gradeEnum("grade").notNull(),
    verdict: verdictEnum("verdict").notNull(),
    predicted_at: timestamp("predicted_at", { withTimezone: true }).notNull().defaultNow(),
    kickoff_at: timestamp("kickoff_at", { withTimezone: true }).notNull(),
    outcome: legOutcome("outcome").notNull().default("PENDING"),
    settled_at: timestamp("settled_at", { withTimezone: true }),
  },
  (t) => [
    unique("prediction_log_unique").on(t.fixture_id, t.market_key, t.pick_key, t.model_version, t.predicted_at),
    index("prediction_log_pending").on(t.outcome),
    index("prediction_log_settled").on(t.settled_at),
  ],
);

export const trackRecordDaily = pgTable("track_record_daily", {
  day: date("day").primaryKey(),
  settled: integer("settled").notNull(),
  brier: numeric("brier", { precision: 8, scale: 6 }),
  log_loss: numeric("log_loss", { precision: 8, scale: 6 }),
  calibration: jsonb("calibration").notNull(),
  by_verdict: jsonb("by_verdict").notNull(),
});
