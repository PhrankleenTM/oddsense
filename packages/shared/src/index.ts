export const BOOKMAKERS = ["sportybet", "bet9ja", "betking"] as const;
export type BookmakerId = (typeof BOOKMAKERS)[number];

export const VERDICTS = ["KEEP", "MAYBE", "CUT", "NA"] as const;
export type Verdict = (typeof VERDICTS)[number];

export const GRADES = ["A", "B", "C"] as const;
export type Grade = (typeof GRADES)[number];

export const CUT_MODES = ["SAFEST", "BALANCED", "VALUE"] as const;
export type CutMode = (typeof CUT_MODES)[number];

export const RISK_FLAGS = [
  "DERBY",
  "ROTATION_RISK",
  "DEAD_RUBBER",
  "KEY_INJURY",
  "THIN_DATA",
  "FIXTURE_CONGESTION",
  "SECOND_LEG",
  "WEATHER",
  "MARKET_DISAGREES",
  "LOW_SCORING_TREND",
  "HIGH_SCORING_TREND",
  "NEW_MANAGER",
] as const;
export type RiskFlag = (typeof RISK_FLAGS)[number];

export const APP_NAME = "Oddsense";
