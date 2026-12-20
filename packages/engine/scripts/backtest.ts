import fs from "node:fs";
import { derive1x2, devig, fitDixonColes, scorelineMatrix, type MatchResult } from "../src/index";

interface Row {
  date: Date;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  odds?: [number, number, number];
}

function parseDate(value: string): Date | null {
  const parts = value.trim().split("/").map(Number);
  if (parts.length !== 3) return null;
  const [d, m, y] = parts;
  const year = y! < 100 ? 2000 + y! : y!;
  return new Date(year, m! - 1, d!);
}

function parseCsv(text: string): Row[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const header = lines[0]!.split(",").map((h) => h.trim());
  const idx = (name: string) => header.indexOf(name);
  const rows: Row[] = [];

  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const date = parseDate(cells[idx("Date")] ?? "");
    const hg = Number(cells[idx("FTHG")]);
    const ag = Number(cells[idx("FTAG")]);
    if (!date || !Number.isFinite(hg) || !Number.isFinite(ag)) continue;
    const oh = Number(cells[idx("B365H")]);
    const od = Number(cells[idx("B365D")]);
    const oa = Number(cells[idx("B365A")]);
    rows.push({
      date,
      home: cells[idx("HomeTeam")] ?? "",
      away: cells[idx("AwayTeam")] ?? "",
      homeGoals: hg,
      awayGoals: ag,
      odds: oh > 1 && od > 1 && oa > 1 ? [oh, od, oa] : undefined,
    });
  }
  return rows.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function brier(p: [number, number, number], actual: 0 | 1 | 2): number {
  return p.reduce((acc, pi, i) => acc + Math.pow(pi - (i === actual ? 1 : 0), 2), 0) as number;
}

function logLoss(p: [number, number, number], actual: 0 | 1 | 2): number {
  return -Math.log(Math.max(1e-12, p[actual]));
}

function rps(p: [number, number, number], actual: 0 | 1 | 2): number {
  const cp = [p[0], p[0] + p[1]];
  const ca = [actual === 0 ? 1 : 0, actual <= 1 ? 1 : 0];
  return ((Math.pow(cp[0]! - ca[0]!, 2) + Math.pow(cp[1]! - ca[1]!, 2)) / 2);
}

function outcomeOf(homeGoals: number, awayGoals: number): 0 | 1 | 2 {
  return homeGoals > awayGoals ? 0 : homeGoals === awayGoals ? 1 : 2;
}

function main() {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: pnpm backtest <path-to-football-data.csv>");
    process.exit(1);
  }
  if (!fs.existsSync(path)) {
    console.error(`File not found: ${path}`);
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(path, "utf8"));
  if (rows.length < 50) {
    console.error("Not enough rows in the CSV.");
    process.exit(1);
  }

  const split = Math.floor(rows.length * 0.8);
  const train = rows.slice(0, split);
  const test = rows.slice(split);

  const matches: MatchResult[] = train.map((r) => ({
    date: r.date,
    homeTeamId: r.home,
    awayTeamId: r.away,
    homeGoals: r.homeGoals,
    awayGoals: r.awayGoals,
  }));

  const fit = fitDixonColes(matches);
  console.log(`Train ${train.length} matches, test ${test.length}. Iterations ${fit.iterations}, rho ${fit.rho}.`);

  let modelBrier = 0;
  let modelLog = 0;
  let modelRps = 0;
  let marketBrier = 0;
  let marketLog = 0;
  let marketRps = 0;
  let evaluated = 0;
  let marketEvaluated = 0;
  const buckets = new Map<number, { n: number; predicted: number; hits: number }>();

  for (const row of test) {
    const attackHome = fit.attack[row.home] ?? 0;
    const attackAway = fit.attack[row.away] ?? 0;
    const defenceHome = fit.defence[row.home] ?? 0;
    const defenceAway = fit.defence[row.away] ?? 0;
    const lh = Math.exp(fit.mu + fit.homeAdvantage + attackHome - defenceAway);
    const la = Math.exp(fit.mu + attackAway - defenceHome);
    const r = derive1x2(scorelineMatrix(lh, la, fit.rho));
    const p: [number, number, number] = [r.home, r.draw, r.away];
    const actual = outcomeOf(row.homeGoals, row.awayGoals);

    modelBrier += brier(p, actual);
    modelLog += logLoss(p, actual);
    modelRps += rps(p, actual);
    evaluated++;

    const bucket = Math.min(9, Math.max(0, Math.round(p[0] * 10) - 1));
    const b = buckets.get(bucket) ?? { n: 0, predicted: 0, hits: 0 };
    b.n++;
    b.predicted += p[0];
    b.hits += actual === 0 ? 1 : 0;
    buckets.set(bucket, b);

    if (row.odds) {
      const mp = devig(row.odds);
      const m: [number, number, number] = [mp[0]!, mp[1]!, mp[2]!];
      marketBrier += brier(m, actual);
      marketLog += logLoss(m, actual);
      marketRps += rps(m, actual);
      marketEvaluated++;
    }
  }

  console.log("");
  console.log(`Model    Brier ${(modelBrier / evaluated).toFixed(4)}  LogLoss ${(modelLog / evaluated).toFixed(4)}  RPS ${(modelRps / evaluated).toFixed(4)}`);
  if (marketEvaluated > 0) {
    console.log(`Market   Brier ${(marketBrier / marketEvaluated).toFixed(4)}  LogLoss ${(marketLog / marketEvaluated).toFixed(4)}  RPS ${(marketRps / marketEvaluated).toFixed(4)}`);
  }
  console.log("");
  console.log("Calibration for home win probability (10 buckets):");
  for (const [bucket, b] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
    console.log(`  ${bucket * 10}-${bucket * 10 + 10}%: n=${b.n} predicted=${(b.predicted / b.n).toFixed(3)} observed=${(b.hits / b.n).toFixed(3)}`);
  }
}

main();
