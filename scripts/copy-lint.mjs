import fs from "node:fs";
import path from "node:path";

const banned = ["guaranteed", "sure win", "fixed match", "100% win", "risk free"];
const roots = ["apps/web/app", "apps/web/components"];
const extensions = new Set([".ts", ".tsx"]);
const hits = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules") walk(full);
    } else if (extensions.has(path.extname(entry.name))) {
      const text = fs.readFileSync(full, "utf8").toLowerCase();
      for (const phrase of banned) {
        if (text.includes(phrase)) hits.push(`${full}: "${phrase}"`);
      }
    }
  }
}

for (const root of roots) walk(root);

if (hits.length > 0) {
  console.error("Banned betting phrases found:");
  for (const hit of hits) console.error("  " + hit);
  process.exit(1);
}

console.log("Copy lint passed");
