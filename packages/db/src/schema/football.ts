import {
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
import { users } from "./auth";
import { aliasStatus } from "./enums";

export const leagues = pgTable("leagues", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider_id: text("provider_id").notNull().unique(),
  name: text("name").notNull(),
  country: text("country"),
  type: text("type").notNull(),
  tier: integer("tier"),
  enabled: boolean("enabled").notNull().default(false),
  analysis_mode: text("analysis_mode").notNull().default("full"),
  strength_prior: numeric("strength_prior", { precision: 6, scale: 3 }).notNull().default("0"),
});

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider_id: text("provider_id").notNull().unique(),
  name: text("name").notNull(),
  short_name: text("short_name"),
  country: text("country"),
  is_national: boolean("is_national").notNull().default(false),
  is_youth: boolean("is_youth").notNull().default(false),
  is_women: boolean("is_women").notNull().default(false),
  is_reserve: boolean("is_reserve").notNull().default(false),
  normalised_name: text("normalised_name").notNull(),
  logo_url: text("logo_url"),
});

export const teamAliases = pgTable(
  "team_aliases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    team_id: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    alias: text("alias").notNull(),
    normalised_alias: text("normalised_alias").notNull(),
    source: text("source").notNull(),
    status: aliasStatus("status").notNull().default("pending"),
    created_by: uuid("created_by").references(() => users.id),
    reviewed_by: uuid("reviewed_by").references(() => users.id),
    created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("team_aliases_unique").on(t.team_id, t.normalised_alias)],
);

export const fixtures = pgTable(
  "fixtures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider_id: text("provider_id").notNull().unique(),
    league_id: uuid("league_id")
      .notNull()
      .references(() => leagues.id),
    season: integer("season"),
    round: text("round"),
    kickoff_at: timestamp("kickoff_at", { withTimezone: true }).notNull(),
    home_team_id: uuid("home_team_id")
      .notNull()
      .references(() => teams.id),
    away_team_id: uuid("away_team_id")
      .notNull()
      .references(() => teams.id),
    venue_neutral: boolean("venue_neutral").notNull().default(false),
    status: text("status").notNull(),
    home_goals: integer("home_goals"),
    away_goals: integer("away_goals"),
    ht_home_goals: integer("ht_home_goals"),
    ht_away_goals: integer("ht_away_goals"),
    last_synced_at: timestamp("last_synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("fixtures_kickoff").on(t.kickoff_at),
    index("fixtures_teams").on(t.home_team_id, t.away_team_id),
    index("fixtures_league_kickoff").on(t.league_id, t.kickoff_at),
  ],
);

export const fixtureOdds = pgTable(
  "fixture_odds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fixture_id: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    market_key: text("market_key").notNull(),
    odds_median: numeric("odds_median", { precision: 10, scale: 3 }).notNull(),
    odds_best: numeric("odds_best", { precision: 10, scale: 3 }),
    bookmaker_count: integer("bookmaker_count").notNull(),
    snapshot_at: timestamp("snapshot_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("fixture_odds_unique").on(t.fixture_id, t.market_key)],
);

export const fixtureInjuries = pgTable(
  "fixture_injuries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fixture_id: uuid("fixture_id")
      .notNull()
      .references(() => fixtures.id, { onDelete: "cascade" }),
    team_id: uuid("team_id")
      .notNull()
      .references(() => teams.id),
    player_name: text("player_name").notNull(),
    status: text("status").notNull(),
    reason: text("reason"),
    is_key_player: boolean("is_key_player"),
    snapshot_at: timestamp("snapshot_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("fixture_injuries_fixture").on(t.fixture_id)],
);

export const h2hCache = pgTable(
  "h2h_cache",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    team_a_id: uuid("team_a_id")
      .notNull()
      .references(() => teams.id),
    team_b_id: uuid("team_b_id")
      .notNull()
      .references(() => teams.id),
    meetings: jsonb("meetings").notNull(),
    fetched_at: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("h2h_cache_unique").on(t.team_a_id, t.team_b_id)],
);

export const teamRatings = pgTable(
  "team_ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    league_id: uuid("league_id")
      .notNull()
      .references(() => leagues.id),
    team_id: uuid("team_id")
      .notNull()
      .references(() => teams.id),
    attack: numeric("attack", { precision: 8, scale: 5 }).notNull(),
    defence: numeric("defence", { precision: 8, scale: 5 }).notNull(),
    matches_used: integer("matches_used").notNull(),
    league_mu: numeric("league_mu", { precision: 8, scale: 5 }).notNull(),
    league_home_adv: numeric("league_home_adv", { precision: 8, scale: 5 }).notNull(),
    league_rho: numeric("league_rho", { precision: 8, scale: 5 }).notNull(),
    model_version: text("model_version").notNull(),
    fitted_at: timestamp("fitted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("team_ratings_unique").on(t.league_id, t.team_id, t.model_version),
    index("team_ratings_latest").on(t.team_id, t.fitted_at),
  ],
);

export const modelVersions = pgTable("model_versions", {
  version: text("version").primaryKey(),
  config: jsonb("config").notNull(),
  backtest: jsonb("backtest"),
  is_active: boolean("is_active").notNull().default(false),
  created_at: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
