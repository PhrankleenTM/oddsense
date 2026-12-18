import {
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { guestSessions, users } from "./auth";
import { paymentStatus, subStatus } from "./enums";
import { analyses } from "./slips";

export const plans = pgTable("plans", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  price_kobo: integer("price_kobo").notNull(),
  interval: text("interval"),
  recurring: boolean("recurring").notNull().default(false),
  paystack_plan_code: text("paystack_plan_code"),
  entitlements: jsonb("entitlements").notNull(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plan_code: text("plan_code")
      .notNull()
      .references(() => plans.code),
    status: subStatus("status").notNull(),
    current_period_start: timestamp("current_period_start", { withTimezone: true }).notNull(),
    current_period_end: timestamp("current_period_end", { withTimezone: true }).notNull(),
    cancel_at_period_end: boolean("cancel_at_period_end").notNull().default(false),
    paystack_subscription_code: text("paystack_subscription_code"),
    paystack_customer_code: text("paystack_customer_code"),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("subs_user").on(t.user_id, t.status)],
);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  user_id: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  plan_code: text("plan_code")
    .notNull()
    .references(() => plans.code),
  subscription_id: uuid("subscription_id").references(() => subscriptions.id),
  amount_kobo: integer("amount_kobo").notNull(),
  currency: text("currency").notNull().default("NGN"),
  status: paymentStatus("status").notNull().default("pending"),
  provider: text("provider").notNull().default("paystack"),
  reference: text("reference").notNull().unique(),
  provider_txn_id: text("provider_txn_id"),
  channel: text("channel"),
  paid_at: timestamp("paid_at", { withTimezone: true }),
  raw: jsonb("raw"),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    event_id: text("event_id").notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    processed_at: timestamp("processed_at", { withTimezone: true }),
    error: text("error"),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("webhook_events_unique").on(t.provider, t.event_id)],
);

export const usageLedger = pgTable(
  "usage_ledger",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    user_id: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    guest_session_id: uuid("guest_session_id").references(() => guestSessions.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    units: integer("units").notNull().default(1),
    analysis_id: uuid("analysis_id").references(() => analyses.id, { onDelete: "set null" }),
    day_lagos: date("day_lagos").notNull(),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("usage_user_day").on(t.user_id, t.day_lagos, t.action)],
);

export const creditGrants = pgTable("credit_grants", {
  id: uuid("id").primaryKey().defaultRandom(),
  user_id: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  analyses: integer("analyses").notNull(),
  reason: text("reason").notNull(),
  granted_by: uuid("granted_by").references(() => users.id),
  expires_at: timestamp("expires_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const promoCodes = pgTable("promo_codes", {
  code: text("code").primaryKey(),
  type: text("type").notNull(),
  value: integer("value").notNull(),
  max_redemptions: integer("max_redemptions"),
  redeemed: integer("redeemed").notNull().default(0),
  expires_at: timestamp("expires_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
});

export const promoRedemptions = pgTable(
  "promo_redemptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code")
      .notNull()
      .references(() => promoCodes.code),
    user_id: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("promo_redemptions_unique").on(t.code, t.user_id)],
);
