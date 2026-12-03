// Builds the Medicare Code Editor lists (src/data/msdrg/mce-<version>.json.gz) from the CMS
// "Definitions of Medicare Code Edits" text file (public, cms.gov → MS-DRG classifications and software):
//   node src/scripts/buildMce.js "<Definitions of Medicare Code Edits_v_44_0.txt>" v44
// Only Chapter 1 (the edit lists) is read; Chapter 2 lists the year's changes.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const [file, version] = process.argv.slice(2);
if (!file || !version) {
  console.error('Usage: node src/scripts/buildMce.js <definitions.txt> <version>');
  process.exit(1);
}

// Heading text → list it starts (null = a heading whose codes are not used).
const HEADINGS = [
  [/^A\. Perinatal\/Newborn diagnoses/, 'newborn'],
  [/^B\. Pediatric diagnoses/, 'pediatric'],
  [/^C\. Maternity diagnoses/, 'maternity'],
  [/^D\. Adult diagnoses/, 'adult'],
  [/^Manifestation codes not allowed as principal diagnosis/, 'manifestation'],
  [/^Questionable admission codes/, 'questionable'],
  [/^Questionable obstetric admission/, null],
  [/^1\. Cesarean section procedure codes/, 'cesarean'],
  [/^2\. Vaginal delivery procedure codes/, 'vaginal'],
  [/^3\. Outcome of delivery diagnoses codes/, 'deliveryOutcome'],
  [/^Unacceptable principal diagnosis codes/, 'unacceptable'],
  [/^A\. Non-covered procedure codes/, 'nonCovered'],
  [/^A\. Limited coverage codes/, 'limitedCoverage'],
  [/^Wrong procedure performed codes/, 'wrongProcedure'],
  [/^20\. Unspecified code/, 'unspecified'],
];

const lines = fs.readFileSync(file, 'latin1').split(/\r?\n/);
const start = lines.findIndex((l, i) => i > 30 && /^Chapter 1: Edit code lists\s*$/.test(l));
const end = lines.findIndex((l, i) => i > start && /^Chapter 2: Code list changes\s*$/.test(l));
const lists = {};
const requiresSecondary = [];
let cur = null;
lines.slice(start, end).forEach((l) => {
  const code = l.match(/^(\*?)([A-Z0-9]{3,7})\t/);
  if (code) {
    if (!cur) return;
    (lists[cur] = lists[cur] || []).push(code[2]);
    if (code[1] && cur === 'unacceptable') requiresSecondary.push(code[2]);
    return;
  }
  const h = HEADINGS.find(([re]) => re.test(l));
  if (h) cur = h[1];
  else if (/^\d{1,2}\. [A-Z]/.test(l) || /^[B-G]\. /.test(l)) cur = cur === 'nonCovered' || cur === 'limitedCoverage' || /^\d/.test(l) ? null : cur;
});

const out = { version, built: new Date().toISOString().slice(0, 10), ...Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, [...new Set(v)].join(',')])), requiresSecondary: requiresSecondary.join(',') };
const target = path.join(__dirname, '..', 'data', 'msdrg', `mce-${version}.json.gz`);
fs.writeFileSync(target, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(Object.entries(lists).map(([k, v]) => `${k} ${v.length}`).join(' · '), `· requiresSecondary ${requiresSecondary.length} → ${target}`);
