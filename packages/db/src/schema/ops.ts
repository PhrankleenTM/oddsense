import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { bookmakerId } from "./enums";
import { trackedSlips } from "./tracking";

export const bookmakerHealth = pgTable("bookmaker_health", {
  bookmaker: bookmakerId("bookmaker").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  circuit_state: text("circuit_state").notNull().default("closed"),
  last_success_at: timestamp("last_success_at", { withTimezone: true }),
  last_error_at: timestamp("last_error_at", { withTimezone: true }),
  last_error: text("last_error"),
  success_24h: integer("success_24h").notNull().default(0),
  failure_24h: integer("failure_24h").notNull().default(0),
});

export const unmappedMarkets = pgTable(
  "unmapped_markets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookmaker: bookmakerId("bookmaker").notNull(),
    market_label_raw: text("market_label_raw").notNull(),
    pick_label_raw: text("pick_label_raw"),
    seen_count: integer("seen_count").notNull().default(1),
    last_seen_at: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("unmapped_markets_unique").on(t.bookmaker, t.market_label_raw)],
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  user_id: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const alerts = pgTable(
  "alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tracked_slip_id: uuid("tracked_slip_id").references(() => trackedSlips.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    channel: text("channel").notNull(),
    payload: jsonb("payload").notNull(),
    sent_at: timestamp("sent_at", { withTimezone: true }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("alerts_user").on(t.user_id)],
);

export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  rollout_percent: integer("rollout_percent").notNull().default(100),
  note: text("note"),
});

export const jobRuns = pgTable("job_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  job: text("job").notNull(),
  status: text("status").notNull(),
  started_at: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finished_at: timestamp("finished_at", { withTimezone: true }),
  stats: jsonb("stats"),
  error: text("error"),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actor_id: uuid("actor_id").references(() => users.id),
    action: text("action").notNull(),
    target_type: text("target_type"),
    target_id: text("target_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    ip_hash: text("ip_hash"),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_actor").on(t.actor_id)],
);

export const rateLimitEvents = pgTable(
  "rate_limit_events",
  {
    key: text("key").notNull(),
    window_start: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull(),
  },
  (t) => [unique("rate_limit_events_unique").on(t.key, t.window_start)],
);
