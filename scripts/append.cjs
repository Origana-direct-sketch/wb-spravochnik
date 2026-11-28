// Добавление применимости «артикул → ID» в справочник с валидацией.
// multitool-node scripts/append.cjs <артикул> <id,id,...> [--file путь]
// multitool-node scripts/append.cjs --check     — проверка целостности applicability.tsv
const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "data", "applicability.tsv");
const CAT = path.join(__dirname, "..", "data", "autokatalog.tsv");

const catIds = new Set();
{
  const raw = fs.readFileSync(CAT, "utf8").replace(/^\uFEFF/, "");
  for (const line of raw.split(/\r?\n/).filter(Boolean).slice(1)) catIds.add(line.split("\t")[1]);
}

function loadApplicability(file) {
  if (!fs.existsSync(file)) return { rows: [], header: ["article", "wb_id", "brand", "model", "year_from", "year_to"] };
  const lines = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  const header = lines[0].split("\t");
  const rows = lines.slice(1).map((l) => l.split("\t"));
  return { rows, header };
}

function groupInfo(id) {
  // не нужно здесь — бренд/модель подтягиваются из каталога при экспорте
  return "";
}

const args = process.argv.slice(2);
const fileIdx = args.indexOf("--file");
const file = fileIdx >= 0 ? args[fileIdx + 1] : APP;
const art = args.find((a) => !a.startsWith("--"));
const ids = args.find((a) => a && !a.startsWith("--") && a !== art);

if (args.includes("--check")) {
  const { rows } = loadApplicability(file);
  const seen = new Set();
  let dups = 0, unknown = 0;
  for (const r of rows) {
    const art = r[0], id = r[1];
    const k = art + "|" + id;
    if (seen.has(k)) dups++;
    seen.add(k);
    if (!catIds.has(id)) unknown++;
  }
  console.log(`строк: ${rows.length}, дублей пар: ${dups}, неизвестных каталогу ID: ${unknown}`);
  process.exit(dups || unknown ? 2 : 0);
}

if (!art || !ids) {
  console.log('нужно: append.cjs <артикул> <id,id,...> [--file путь] | append.cjs --check');
  process.exit(1);
}

const input = [...new Set(ids.split(",").map((s) => s.trim()).filter(Boolean))];
const unknown = input.filter((i) => !catIds.has(i));
if (unknown.length) {
  console.error(`ABORT: нет в Автокаталоге: ${unknown.slice(0, 20).join(", ")}`);
  process.exit(2);
}

const { rows, header } = loadApplicability(file);
const seen = new Set(rows.map((r) => r[0] + "|" + r[1]));
let added = 0, skipped = 0;
const news = [];
for (const id of input) {
  const k = art + "|" + id;
  if (seen.has(k)) { skipped++; continue; }
  seen.add(k);
  news.push([art, id, "", "", "", ""]);
  added++;
}
if (added) {
  fs.writeFileSync(file, header.join("\t") + "\n" + [...rows, ...news].map((r) => r.join("\t")).join("\n") + "\n", "utf8");
}
console.log(`${art}: добавлено ${added}, уже было ${skipped}. Всего в файле пар: ${seen.size}`);
console.log(`ВНИМАНИЕ: бренд/модель подтянутся при пере-экспорте из Подборщика или вручную. Не забудьте: git add/commit/push + запись в CHANGELOG.md`);