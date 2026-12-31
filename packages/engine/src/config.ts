export const defaultConfig = {
  xi: Math.LN2 / 180,
  learningRate: 0.05,
  maxIterations: 400,
  tolerance: 1e-6,
  l2: 0.01,
  rhoBounds: [-0.2, 0.2] as [number, number],
  maxGoals: 10,
  formScale: 0.06,
  formClamp: 0.08,
  halfTimeRate: 0.45,
  wH2h: 0.15,
  h2hPrior: 8,
  wH2hGoals: 0.1,
  wModel: 0.5,
  wMarket: 0.5,
  wMarketGradeC: 0.8,
  verdictKeep: 0.72,
  verdictCut: 0.55,
  minProbability: 0.02,
  maxProbability: 0.98,
} as const;

type Widen<T> =
  T extends number
    ? number
    : T extends readonly [number, number]
      ? readonly [number, number]
      : T;

export type EngineConfig = {
  readonly [K in keyof typeof defaultConfig]:
    Widen<(typeof defaultConfig)[K]>;
};