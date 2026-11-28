// Поиск ID машин в справочнике WB по бренду и модели.
// multitool-node scripts/find.cjs "<бренд>" "<регексп модели>" [год] [--ids] [--limit N]
// Пример: multitool-node scripts/find.cjs MERCEDES-BENZ "SPRINTER.*B907|B910" 2019 --ids
const fs = require("fs");
const path = require("path");

const DATA = path.join(__dirname, "..", "data", "autokatalog.tsv");

function loadCatalog() {
  const raw = fs.readFileSync(DATA, "utf8").replace(/^\uFEFF/, "");
  const rows = [];
  for (const line of raw.split(/\r?\n/).filter(Boolean).slice(1)) {
    const c = line.split("\t");
    rows.push({
      id: c[1],
      brand: c[2],
      model: c[3],
      mod: c[4] || "",
      y1: +c[5] || 0,
      y2: +c[6] || 0,
    });
  }
  return rows;
}

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const pos = args.filter((a) => !a.startsWith("--"));
const limitIdx = args.indexOf("--limit");
const limit = limitIdx >= 0 ? +args[limitIdx + 1] || 0 : 0;

const brandRe = pos[0] ? new RegExp(pos[0], "i") : null;
const modelRe = pos[1] ? new RegExp(pos[1], "i") : null;
const year = pos[2] ? +pos[2] : 0;

if (!brandRe || !modelRe) {
  console.log('нужно: find.cjs "<бренд-регексп>" "<модель-регексп>" [год] [--ids] [--limit N]');
  process.exit(1);
}

const rows = loadCatalog();
const hits = rows.filter((r) => brandRe.test(r.brand) && modelRe.test(r.model));

const groups = new Map();
for (const r of hits) {
  const key = r.brand + " | " + r.model;
  if (!groups.has(key)) groups.set(key, { y1: r.y1, y2: r.y2, ids: [] });
  const g = groups.get(key);
  g.y1 = Math.min(g.y1 || r.y1, r.y1 || g.y1);
  g.y2 = Math.max(g.y2, r.y2);
  if (year && (r.y2 && year > r.y2 || r.y1 && year < r.y1)) continue;
  g.ids.push(r.id);
}

const out = [...groups.entries()].sort((a, b) => b[1].ids.length - a[1].ids.length);
let total = 0;
for (const [key, g] of out.slice(0, limit || out.length)) {
  const uniq = [...new Set(g.ids)];
  total += uniq.length;
  const years = (g.y1 || "?") + ".." + (g.y2 || "н.в.");
  console.log(`${key} | ${years} | ${uniq.length}${flags.has("--ids") ? " | " + uniq.join(",") : ""}`);
}
const all = [...new Set(out.flatMap(([, g]) => g.ids))];
console.log(`--- групп: ${out.length}, ID всего: ${all.length}${year ? ` (фильтр год ${year})` : ""}`);
if (flags.has("--ids")) console.log(all.join(","));
