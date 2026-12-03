// Builds the ICD-10-PCS builder data (src/data/pcs/<version>.json.gz) from the CMS "ICD-10-PCS Code
// Tables and Index" files (public, cms.gov → ICD-10 → ICD-10-PCS):
//   node src/scripts/buildPcsTables.js <icd10pcs_tables_YYYY.xml> <icd10pcs_definitions_YYYY.xml> <version>
// Output:
//   tables: { "0SR": { a: [[title, code, label] × 3], def, rows: [[[pos4 values], [pos5], [pos6], [pos7]]] } }
//            each value [code, label]; a row lists the combinations valid with each other
//   axes:   { "0": { "4": "Body Part", … } }  axis titles per section
//   defs:   { "0": { "3": { "Replacement": "Putting in or on …" }, "5": { "Open": "…" } } }
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const [tablesFile, defsFile, version] = process.argv.slice(2);
if (!tablesFile || !defsFile || !version) {
  console.error('Usage: node src/scripts/buildPcsTables.js <tables.xml> <definitions.xml> <version>');
  process.exit(1);
}

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const all = (re, s) => [...s.matchAll(re)];
const tag = (name, s) => {
  const m = s.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? unescape(m[1]) : '';
};
// <axis pos="n"> … </axis> blocks with their title and labels.
const axesOf = (s) =>
  all(/<axis pos="(\d)"[^>]*>([\s\S]*?)<\/axis>/g, s).map(([, pos, body]) => ({
    pos: Number(pos),
    title: tag('title', body),
    def: tag('definition', body),
    labels: all(/<label code="([^"]+)">([\s\S]*?)<\/label>/g, body).map(([, c, l]) => [c, unescape(l)]),
  }));

const tablesXml = fs.readFileSync(tablesFile, 'utf8');
const tables = {};
const axes = {};
let rowCount = 0;
all(/<pcsTable>([\s\S]*?)<\/pcsTable>/g, tablesXml).forEach(([, body]) => {
  const head = axesOf(body.split('<pcsRow')[0]);
  const key = head.map((a) => a.labels[0][0]).join('');
  const t = {
    a: head.map((a) => [a.title, a.labels[0][0], a.labels[0][1]]),
    def: head[2] ? head[2].def : '',
    rows: [],
  };
  all(/<pcsRow[^>]*>([\s\S]*?)<\/pcsRow>/g, body).forEach(([, row]) => {
    const ax = axesOf(row).sort((a, b) => a.pos - b.pos);
    const sec = key[0];
    axes[sec] = axes[sec] || {};
    head.concat(ax).forEach((a) => (axes[sec][a.pos] = axes[sec][a.pos] || a.title));
    t.rows.push(ax.map((a) => a.labels));
    rowCount++;
  });
  tables[key] = t;
});

const defsXml = fs.readFileSync(defsFile, 'utf8');
const defs = {};
all(/<section code="([^"]+)">([\s\S]*?)<\/section>/g, defsXml).forEach(([, sec, body]) => {
  defs[sec] = {};
  all(/<axis pos="(\d)">([\s\S]*?)<\/axis>/g, body).forEach(([, pos, ab]) => {
    const terms = {};
    all(/<terms>([\s\S]*?)<\/terms>/g, ab).forEach(([, tb]) => {
      const def = tag('definition', tb);
      const exp = tag('explanation', tb);
      all(/<title>([\s\S]*?)<\/title>/g, tb).forEach(([, title]) => {
        terms[unescape(title)] = exp ? `${def} ${exp}` : def;
      });
    });
    defs[sec][pos] = terms;
  });
});

const out = { version, built: new Date().toISOString().slice(0, 10), tables, axes, defs };
const dir = path.join(__dirname, '..', 'data', 'pcs');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${version}.json.gz`);
fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(`${Object.keys(tables).length} tables, ${rowCount} rows, ${Object.keys(defs).length} definition sections → ${file} (${(fs.statSync(file).size / 1e6).toFixed(2)} MB)`);
