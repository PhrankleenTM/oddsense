import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["user", "admin"]);
export const bookmakerId = pgEnum("bookmaker_id", ["sportybet", "bet9ja", "betking"]);
export const slipSource = pgEnum("slip_source", ["code", "manual", "screenshot", "merge"]);
export const legStatus = pgEnum("leg_status", ["UPCOMING", "LIVE", "FINISHED", "VOID", "UNKNOWN"]);
export const matchMethod = pgEnum("match_method", ["alias", "exact", "fuzzy", "manual", "none"]);
export const analysisStatus = pgEnum("analysis_status", ["queued", "running", "complete", "failed", "cancelled"]);
export const verdictEnum = pgEnum("verdict", ["KEEP", "MAYBE", "CUT", "NA"]);
export const gradeEnum = pgEnum("grade", ["A", "B", "C"]);
export const cutMode = pgEnum("cut_mode", ["SAFEST", "BALANCED", "VALUE"]);
export const legOutcome = pgEnum("leg_outcome", ["PENDING", "WON", "HALF_WON", "LOST", "HALF_LOST", "PUSH", "VOID"]);
export const subStatus = pgEnum("sub_status", ["active", "past_due", "canceled", "expired"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "success", "failed", "abandoned", "refunded"]);
export const aliasStatus = pgEnum("alias_status", ["pending", "approved", "rejected"]);
