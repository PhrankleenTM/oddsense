
import fs from "node:fs";
import path from "node:path";

export interface FootballRow {
  date: Date;
  league: string;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  odds?: [number, number, number];
}

export interface DatasetResult {
  rows: FootballRow[];
  filesLoaded: number;
  invalidRows: number;
  duplicateRows: number;
}

function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      record.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;

      record.push(cell);

      if (record.some((value) => value.trim() !== "")) {
        records.push(record);
      }

      record = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  record.push(cell);

  if (record.some((value) => value.trim() !== "")) {
    records.push(record);
  }

  return records;
}

function parseDate(value: string): Date | null {
  const input = value.trim();

  const european = input.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/,
  );

  if (european) {
    const day = Number(european[1]);
    const month = Number(european[2]);
    let year = Number(european[3]);

    if (year < 100) year += 2000;

    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }

    return date;
  }

  const iso = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);

    const date = new Date(Date.UTC(year, month - 1, day));

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }

    return date;
  }

  return null;
}

function normaliseTeam(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseNumber(value: string | undefined): number | null {
  if (!value || value.trim() === "") return null;

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function loadFile(filePath: string, league: string): {
  rows: FootballRow[];
  invalidRows: number;
} {
  const content = fs.readFileSync(filePath, "utf8");
  const records = parseCsvRecords(content);

  if (records.length < 2) {
    return { rows: [], invalidRows: 0 };
  }

  const headers = records[0]!.map((header) =>
    header.replace(/^\uFEFF/, "").trim(),
  );

  const index = (name: string) => headers.indexOf(name);

  const required = [
    "Date",
    "HomeTeam",
    "AwayTeam",
    "FTHG",
    "FTAG",
  ];

  for (const column of required) {
    if (index(column) === -1) {
      throw new Error(
        `${path.basename(filePath)} is missing column: ${column}`,
      );
    }
  }

  const rows: FootballRow[] = [];
  let invalidRows = 0;

  for (const cells of records.slice(1)) {
    const date = parseDate(cells[index("Date")] ?? "");

    const home = cells[index("HomeTeam")]?.trim() ?? "";
    const away = cells[index("AwayTeam")]?.trim() ?? "";

    const homeGoals = parseNumber(cells[index("FTHG")]);
    const awayGoals = parseNumber(cells[index("FTAG")]);

    if (
      !date ||
      !home ||
      !away ||
      normaliseTeam(home) === normaliseTeam(away) ||
      homeGoals === null ||
      awayGoals === null ||
      !Number.isInteger(homeGoals) ||
      !Number.isInteger(awayGoals) ||
      homeGoals < 0 ||
      awayGoals < 0
    ) {
      invalidRows++;
      continue;
    }

    const oddsHome = parseNumber(
      index("B365H") === -1 ? undefined : cells[index("B365H")],
    );

    const oddsDraw = parseNumber(
      index("B365D") === -1 ? undefined : cells[index("B365D")],
    );

    const oddsAway = parseNumber(
      index("B365A") === -1 ? undefined : cells[index("B365A")],
    );

    const odds =
      oddsHome !== null &&
      oddsDraw !== null &&
      oddsAway !== null &&
      oddsHome > 1 &&
      oddsDraw > 1 &&
      oddsAway > 1
        ? [oddsHome, oddsDraw, oddsAway] as [number, number, number]
        : undefined;

    rows.push({
      date,
      league,
      home,
      away,
      homeGoals,
      awayGoals,
      odds,
    });
  }

  return { rows, invalidRows };
}

export function loadFootballData(directory: string): DatasetResult {
  if (!fs.existsSync(directory)) {
    throw new Error(`Dataset directory not found: ${directory}`);
  }

  const files = fs.readdirSync(directory)
    .filter((file) => file.toLowerCase().endsWith(".csv"))
    .sort();

  if (files.length === 0) {
    throw new Error("No CSV datasets found.");
  }

  const allRows: FootballRow[] = [];
  let invalidRows = 0;

  for (const file of files) {
    const filePath = path.join(directory, file);
    const league = path.basename(file, ".csv").split("_")[0]!;

    const result = loadFile(filePath, league);

    allRows.push(...result.rows);
    invalidRows += result.invalidRows;
  }

  // Remove duplicate fixtures within the same league.
  const seen = new Set<string>();
  const uniqueRows: FootballRow[] = [];
  let duplicateRows = 0;

  for (const row of allRows) {
    const key = [
      row.league,
      row.date.toISOString().slice(0, 10),
      normaliseTeam(row.home),
      normaliseTeam(row.away),
    ].join("|");

    if (seen.has(key)) {
      duplicateRows++;
      continue;
    }

    seen.add(key);
    uniqueRows.push(row);
  }

  uniqueRows.sort(
    (a, b) => a.date.getTime() - b.date.getTime(),
  );

  return {
    rows: uniqueRows,
    filesLoaded: files.length,
    invalidRows,
    duplicateRows,
  };
}

// Allow this file to be executed directly for dataset inspection.
if (process.argv[1]?.replace(/\\/g, "/").endsWith("/load-data.ts")) {
  try {
    const directory = path.resolve(process.argv[2] ?? "data");
    const result = loadFootballData(directory);

    console.log("\nODDSENSE DATASET REPORT");
    console.log("=======================");
    console.log(`Files loaded: ${result.filesLoaded}`);
    console.log(`Valid matches: ${result.rows.length}`);
    console.log(`Invalid rows: ${result.invalidRows}`);
    console.log(`Duplicate fixtures: ${result.duplicateRows}`);

    const leagues = new Map<string, FootballRow[]>();

    for (const row of result.rows) {
      const existing = leagues.get(row.league) ?? [];
      existing.push(row);
      leagues.set(row.league, existing);
    }

    for (const [league, rows] of leagues) {
      console.log(`\nLeague: ${league}`);
      console.log(`Matches: ${rows.length}`);
      console.log(
        `Date range: ${rows[0]!.date.toISOString().slice(0, 10)} to ${rows[rows.length - 1]!.date.toISOString().slice(0, 10)}`,
      );
    }

    console.log("\nDataset loading completed.");
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  }
}
