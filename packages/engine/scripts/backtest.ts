import path from "node:path";
import { defaultConfig } from "../src/config";
import {
  derive1x2,
  devig,
  fitDixonColes,
  scorelineMatrix,
  type MatchResult,
} from "../src/index";
import { loadFootballData } from "./load-data";

const MIN_TRAINING_MATCHES = 200;
const ITERATION_LIMITS = [400, 800, 1200] as const;
const DIAGNOSTIC_LIMIT = 800;
const HALF_LIFE_DAYS = 180;
const L2 = 0.01;
const DAY_MS = 24 * 60 * 60 * 1000;
const LN2 = Math.log(2);
const BIN_COUNT = 10;

type Outcome = 0 | 1 | 2;
type Probabilities = [number, number, number];

interface Metrics {
  brier: number;
  logLoss: number;
  rps: number;
  count: number;
}

interface CalibrationObservation {
  probability: number;
  actual: number;
}

interface CalibrationBin {
  count: number;
  predicted: number;
  actual: number;
  minimum: number;
  maximum: number;
}

interface EvaluationPair {
  bookmaker: Probabilities;
  model: Probabilities;
  actual: Outcome;
}

function outcomeOf(home: number, away: number): Outcome {
  return home > away ? 0 : home === away ? 1 : 2;
}

function createMetrics(): Metrics {
  return { brier: 0, logLoss: 0, rps: 0, count: 0 };
}

function addMetrics(
  metrics: Metrics,
  probabilities: Probabilities,
  actual: Outcome,
): void {
  const target: Probabilities = [
    actual === 0 ? 1 : 0,
    actual === 1 ? 1 : 0,
    actual === 2 ? 1 : 0,
  ];

  metrics.brier += probabilities.reduce(
    (sum, probability, index) =>
      sum + (probability - target[index]!) ** 2,
    0,
  );

  metrics.logLoss -= Math.log(
    Math.max(probabilities[actual], 1e-15),
  );

  const predictedHome = probabilities[0];
  const predictedHomeOrDraw = probabilities[0] + probabilities[1];
  const actualHome = actual === 0 ? 1 : 0;
  const actualHomeOrDraw = actual !== 2 ? 1 : 0;

  metrics.rps += (
    (predictedHome - actualHome) ** 2 +
    (predictedHomeOrDraw - actualHomeOrDraw) ** 2
  ) / 2;

  metrics.count++;
}

function printCalibration(
  label: string,
  pairs: EvaluationPair[],
  source: "bookmaker" | "model",
): void {
  const outcomes = ["HOME WIN", "DRAW", "AWAY WIN"];

  console.log(`\n${label} EQUAL-FREQUENCY CALIBRATION`);
  console.log("=".repeat(label.length + 30));

  for (let outcome = 0; outcome < 3; outcome++) {
    const observations: CalibrationObservation[] = pairs
      .map((pair) => ({
        probability: pair[source][outcome]!,
        actual: pair.actual === outcome ? 1 : 0,
      }))
      .sort((a, b) => a.probability - b.probability);

    const bins: CalibrationBin[] = Array.from(
      { length: BIN_COUNT },
      () => ({
        count: 0,
        predicted: 0,
        actual: 0,
        minimum: Infinity,
        maximum: -Infinity,
      }),
    );

    for (let index = 0; index < observations.length; index++) {
      const observation = observations[index]!;
      const binIndex = Math.min(
        BIN_COUNT - 1,
        Math.floor(index * BIN_COUNT / observations.length),
      );

      const bin = bins[binIndex]!;

      bin.count++;
      bin.predicted += observation.probability;
      bin.actual += observation.actual;
      bin.minimum = Math.min(bin.minimum, observation.probability);
      bin.maximum = Math.max(bin.maximum, observation.probability);
    }

    let ece = 0;

    console.log(`\n${outcomes[outcome]}`);
    console.log(
      "Predicted range    Count   Predicted   Actual   Difference",
    );

    for (const bin of bins) {
      if (bin.count === 0) continue;

      const predicted = bin.predicted / bin.count;
      const actual = bin.actual / bin.count;
      const difference = predicted - actual;

      ece += (bin.count / observations.length) *
        Math.abs(difference);

      const range =
        `${(bin.minimum * 100).toFixed(1)}-${(bin.maximum * 100).toFixed(1)}%`;

      console.log(
        `${range.padEnd(19)}${String(bin.count).padStart(5)}   ` +
        `${(predicted * 100).toFixed(2).padStart(7)}%   ` +
        `${(actual * 100).toFixed(2).padStart(6)}%   ` +
        `${(difference * 100).toFixed(2).padStart(8)}pp`,
      );
    }

    console.log(
      `ECE: ${(ece * 100).toFixed(3)}% | Observations: ${observations.length}`,
    );
  }
}

function predict(
  fit: ReturnType<typeof fitDixonColes>,
  home: string,
  away: string,
): Probabilities {
  const homeAttack = fit.attack[home] ?? 0;
  const awayAttack = fit.attack[away] ?? 0;
  const homeDefence = fit.defence[home] ?? 0;
  const awayDefence = fit.defence[away] ?? 0;

  const lambdaHome = Math.min(
    10,
    Math.max(
      1e-6,
      Math.exp(
        fit.mu +
        fit.homeAdvantage +
        homeAttack -
        awayDefence,
      ),
    ),
  );

  const lambdaAway = Math.min(
    10,
    Math.max(
      1e-6,
      Math.exp(
        fit.mu +
        awayAttack -
        homeDefence,
      ),
    ),
  );

  const result = derive1x2(
    scorelineMatrix(lambdaHome, lambdaAway, fit.rho),
  );

  return [result.home, result.draw, result.away];
}

function printMetrics(label: string, metrics: Metrics): void {
  const count = metrics.count || 1;

  console.log(
    `${label.padEnd(16)} Brier ${(metrics.brier / count).toFixed(4)}  ` +
    `LogLoss ${(metrics.logLoss / count).toFixed(4)}  ` +
    `RPS ${(metrics.rps / count).toFixed(4)}  Matches ${metrics.count}`,
  );
}

async function main(): Promise<void> {
  const dataDirectory = path.resolve("data");
  const dataset = loadFootballData(dataDirectory);
  const rows = dataset.rows;

  const months = new Map<string, typeof rows>();

  for (const row of rows) {
    const key = row.date.toISOString().slice(0, 7);
    const existing = months.get(key) ?? [];
    existing.push(row);
    months.set(key, existing);
  }

  const windows = [...months.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  );

  const bookmakerMetrics = createMetrics();
  const results = new Map<number, Metrics>();
  const iterationTotals = new Map<number, number>();
  const iterationMaxima = new Map<number, number>();

  for (const limit of ITERATION_LIMITS) {
    results.set(limit, createMetrics());
    iterationTotals.set(limit, 0);
    iterationMaxima.set(limit, 0);
  }

  const evaluationPairs: EvaluationPair[] = [];
  let skippedWindows = 0;

  console.log("\nODDSENSE ITERATION EXPERIMENT");
  console.log("=============================");
  console.log(`Files loaded: ${dataset.filesLoaded}`);
  console.log(`Valid matches: ${rows.length}`);
  console.log(`Invalid rows: ${dataset.invalidRows}`);
  console.log(`Duplicate fixtures: ${dataset.duplicateRows}`);
  console.log(`Walk-forward months: ${windows.length}`);
  console.log(`Minimum training matches: ${MIN_TRAINING_MATCHES}`);
  console.log(`Half-life: ${HALF_LIFE_DAYS} days`);
  console.log(`L2: ${L2}`);
  console.log(`Iteration limits: ${ITERATION_LIMITS.join(", ")}`);

  for (const [month, testRows] of windows) {
    const monthStart = new Date(`${month}-01T00:00:00.000Z`);

    const trainingRows = rows.filter(
      (row) => row.date.getTime() < monthStart.getTime(),
    );

    if (trainingRows.length < MIN_TRAINING_MATCHES) {
      skippedWindows++;
      continue;
    }

    const trainingMatches: MatchResult[] = trainingRows.map((row) => ({
      date: row.date,
      homeTeamId: row.home,
      awayTeamId: row.away,
      homeGoals: row.homeGoals,
      awayGoals: row.awayGoals,
    }));

    const bookmakerProbabilities = new Map<
      (typeof testRows)[number],
      Probabilities
    >();

    for (const row of testRows) {
      if (!row.odds) continue;

      const bookmaker = devig(row.odds);

      const probabilities: Probabilities = [
        bookmaker[0]!,
        bookmaker[1]!,
        bookmaker[2]!,
      ];

      bookmakerProbabilities.set(row, probabilities);
      addMetrics(
        bookmakerMetrics,
        probabilities,
        outcomeOf(row.homeGoals, row.awayGoals),
      );
    }

    for (const limit of ITERATION_LIMITS) {
      const fit = fitDixonColes(trainingMatches, {
        asOf: monthStart,
        config: {
          ...defaultConfig,
          xi: LN2 / (HALF_LIFE_DAYS * DAY_MS),
          l2: L2,
          maxIterations: limit,
        },
      });

      iterationTotals.set(
        limit,
        iterationTotals.get(limit)! + fit.iterations,
      );

      iterationMaxima.set(
        limit,
        Math.max(iterationMaxima.get(limit)!, fit.iterations),
      );

      const metrics = results.get(limit)!;

      for (const row of testRows) {
        const bookmaker = bookmakerProbabilities.get(row);

        if (!bookmaker) continue;

        const model = predict(fit, row.home, row.away);
        const actual = outcomeOf(row.homeGoals, row.awayGoals);

        addMetrics(metrics, model, actual);

        if (limit === DIAGNOSTIC_LIMIT) {
          evaluationPairs.push({
            bookmaker,
            model,
            actual,
          });
        }
      }
    }
  }

  const testCount = results.get(ITERATION_LIMITS[0])!.count;

  console.log("\nWALK-FORWARD SUMMARY");
  console.log("====================");
  console.log(`Evaluated matches per model: ${testCount}`);
  console.log(`Skipped windows: ${skippedWindows}`);

  printMetrics("Bookmaker", bookmakerMetrics);

  for (const limit of ITERATION_LIMITS) {
    const metrics = results.get(limit)!;
    const averageIterations =
      metrics.count > 0
        ? iterationTotals.get(limit)! /
          Math.max(1, windows.length - skippedWindows)
        : 0;

    printMetrics(`${limit} iterations`, metrics);

    console.log(
      `  Average fitted iterations: ${averageIterations.toFixed(1)}`,
    );

    console.log(
      `  Maximum fitted iterations: ${iterationMaxima.get(limit)}`,
    );
  }

  console.log(
    `\nCalibration comparison matches: ${evaluationPairs.length}`,
  );

  console.log(
    `Calibration method: ${BIN_COUNT} equal-frequency bins per outcome`,
  );

  printCalibration("BOOKMAKER", evaluationPairs, "bookmaker");
  printCalibration(`${DIAGNOSTIC_LIMIT}-ITERATION MODEL`, evaluationPairs, "model");

  console.log("\nExperiment completed.");
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
