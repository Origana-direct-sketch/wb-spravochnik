// Экспорт накопленной применимости из заполненного «Подборщика WB» в справочник.
// Использование: multitool-node scripts/export-applicability.cjs "<файл.xlsx>"
const fs = require("fs");
const path = require("path");
const os = require("os");
const JSZip = require(path.join(os.homedir(), ".config", "gigatool", "skills", "xlsx", "vendor", "jszip.bundle.cjs"));

const decode = (s) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d))
    .replace(/&amp;/g, "&");

function parseRows(xml) {
  const rows = [];
  for (const rm of xml.matchAll(/<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = {};
    for (const cm of rm[2].matchAll(/<c[^>]*r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = cm[1], attrs = cm[2] || "", body = cm[3] || "";
      let v = "";
      if (/t="s"/.test(attrs)) { const x = /<v>(\d+)<\/v>/.exec(body); if (x) v = `#S${x[1]}`; }
      else if (/t="inlineStr"/.test(attrs)) { const t = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body); if (t) v = decode(t[1]); }
      else { const x = /<v>([\s\S]*?)<\/v>/.exec(body); if (x) v = decode(x[1]); }
      cells[col] = v;
    }
    rows.push({ n: +rm[1], cells });
  }
  return rows;
}

(async () => {
  const src = process.argv[2] || "C:/Users/PC/Desktop/Шаблоны YM/WB/Подборщик WB Вентилятор печки Origana.xlsx";
  const out = process.argv[3] || path.join(__dirname, "..", "data", "applicability.tsv");
  const catPath = path.join(__dirname, "..", "data", "autokatalog.tsv");

  const zip = await JSZip.loadAsync(fs.readFileSync(src));
  const strings = [];
  const ss = zip.file("xl/sharedStrings.xml");
  if (ss) {
    const sx = await ss.async("string");
    for (const m of sx.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      let acc = "";
      for (const t of m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)) acc += t[1];
      strings.push(decode(acc));
    }
  }
  const wbXml = await zip.file("xl/workbook.xml").async("string");
  const rels = await zip.file("xl/_rels/workbook.xml.rels").async("string");
  const relMap = new Map();
  for (const m of rels.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) relMap.set(m[1], m[2]);
  let target = null;
  for (const m of wbXml.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)) {
    if (decode(m[1]) === "Применимость запчасти к авто") {
      const t = relMap.get(m[2]);
      target = t.startsWith("/") ? t.slice(1) : "xl/" + t;
    }
  }
  const val = (row, col) => {
    let v = row.cells[col] || "";
    if (v.startsWith("#S")) v = strings[+v.slice(2)] || "";
    return v.replace(/\s+/g, " ").trim();
  };

  const cat = new Map();
  const raw = fs.readFileSync(catPath, "utf8").replace(/^\uFEFF/, "");
  for (const line of raw.split(/\r?\n/).filter(Boolean).slice(1)) {
    const c = line.split("\t");
    cat.set(c[1], { brand: c[2], model: c[3], y1: +c[5] || 0, y2: +c[6] || 0 });
  }

  const rowsXml = parseRows(await zip.file(target).async("string")).filter((r) => r.n > 1);
  const seen = new Set();
  const outLines = ["article\twb_id\tbrand\tmodel\tyear_from\tyear_to"];
  let dup = 0, unknown = 0;
  for (const r of rowsXml) {
    const art = val(r, "B"), id = val(r, "C");
    if (!art || !id) continue;
    const k = art + "|" + id;
    if (seen.has(k)) { dup++; continue; }
    seen.add(k);
    const g = cat.get(id);
    if (!g) { unknown++; outLines.push([art, id, "", "", "", ""].join("\t")); continue; }
    outLines.push([art, id, g.brand, g.model, g.y1 || "", g.y2 || ""].join("\t"));
  }
  fs.writeFileSync(out, outLines.join("\n"), "utf8");
  console.log(`строк: ${rowsXml.length}, уникальных пар: ${seen.size}, дублей: ${dup}, неизвестных ID: ${unknown}`);
  console.log(`артикулов: ${new Set(rowsXml.map((r) => val(r, "B"))).size} → ${out}`);
})();
