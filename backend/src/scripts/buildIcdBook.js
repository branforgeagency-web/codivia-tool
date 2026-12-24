// Builds the ICD-10-CM book data (src/data/icdcm/<version>.json.gz) from the CMS "ICD-10-CM Tabular List"
// XML (public, cms.gov → ICD-10 → "Code Tables, Tabular and Index"):
//   node src/scripts/buildIcdBook.js <icd10cm_tabular_YYYY.xml> <version>
// Output:
//   intro:    [{ title, notes: [] }]                       instructional notations (book front page)
//   chapters: [{ n, desc, range, notes, sections: [{ id, desc }] }]
//   sections: { "S70-S79": { ch, desc, notes, codes: [node] } }
//   node:     { c, d, n?: notes, s7?: { note: [], def: [[char, label]] }, k?: [node], b?: 1 (billable), x7?: 1 (needs 7th char) }
//   notes:    { inc, it, ex1, ex2, uac, cf, ca, nt } (only the kinds present; each a list of strings)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const [file, version] = process.argv.slice(2);
if (!file || !version) {
  console.error('Usage: node src/scripts/buildIcdBook.js <icd10cm_tabular_YYYY.xml> <version>');
  process.exit(1);
}

const unescape = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const clean = (s) => unescape(s).replace(/\s+/g, ' ').trim();

// Minimal XML → tree ({ tag, attrs, kids, text }); the tabular file has no mixed content that matters.
const parse = (xml) => {
  const root = { tag: '#root', kids: [] };
  const stack = [root];
  const re = /<(\/?)([A-Za-z][\w.]*)([^>]*?)(\/?)>|<\?[^>]*\?>|<!--[\s\S]*?-->|([^<]+)/g;
  let m;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[5] !== undefined) {
      if (m[5].trim()) top.text = (top.text || '') + m[5];
      continue;
    }
    if (!m[2]) continue;
    if (m[1]) {
      stack.pop();
      continue;
    }
    const attrs = Object.fromEntries([...m[3].matchAll(/(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));
    const node = { tag: m[2], attrs, kids: [] };
    top.kids.push(node);
    if (!m[4]) stack.push(node);
  }
  return root;
};
const kid = (n, tag) => n.kids.find((k) => k.tag === tag);
const kidsOf = (n, tag) => n.kids.filter((k) => k.tag === tag);
const textOf = (n) => (n ? clean(n.text || '') : '');

const NOTE_TAGS = {
  includes: 'inc',
  inclusionTerm: 'it',
  excludes1: 'ex1',
  excludes2: 'ex2',
  useAdditionalCode: 'uac',
  codeFirst: 'cf',
  codeAlso: 'ca',
  notes: 'nt',
};
const notesOf = (n) => {
  const out = {};
  n.kids.forEach((k) => {
    const key = NOTE_TAGS[k.tag];
    if (!key) return;
    const list = kidsOf(k, 'note').map(textOf).filter(Boolean);
    if (list.length) out[key] = (out[key] || []).concat(list);
  });
  return Object.keys(out).length ? out : undefined;
};

let codeCount = 0;
let billable = 0;
// s7: the 7th-character rule in force (from this code or a parent).
const diagOf = (n, s7Parent) => {
  const node = { c: textOf(kid(n, 'name')), d: textOf(kid(n, 'desc')) };
  const notes = notesOf(n);
  if (notes) node.n = notes;
  const s7n = kid(n, 'sevenChrNote');
  const s7d = kid(n, 'sevenChrDef');
  if (s7n || s7d) {
    node.s7 = {
      note: s7n ? kidsOf(s7n, 'note').map(textOf) : [],
      def: s7d ? kidsOf(s7d, 'extension').map((e) => [e.attrs.char, textOf(e)]) : [],
    };
  }
  const s7 = node.s7 && node.s7.def.length ? node.s7 : s7Parent;
  const kids = kidsOf(n, 'diag').map((k) => diagOf(k, s7));
  if (kids.length) node.k = kids;
  else if (s7) node.x7 = 1;
  else {
    node.b = 1;
    billable++;
  }
  codeCount++;
  return node;
};

const root = parse(fs.readFileSync(file, 'utf8'));
const top = kid(root, 'ICD10CM.tabular');
if (!top) throw new Error('Not an ICD-10-CM tabular XML file');

const intro = [];
const introNode = kid(top, 'introduction');
if (introNode) {
  kidsOf(introNode, 'introSection').forEach((s) => {
    const notes = [];
    kidsOf(s, 'instruction').forEach((i) => kidsOf(i, 'note').forEach((nn) => notes.push(textOf(nn))));
    intro.push({ type: s.attrs.type || '', title: textOf(kid(s, 'title')), notes });
  });
}

const chapters = [];
const sections = {};
kidsOf(top, 'chapter').forEach((ch) => {
  const n = textOf(kid(ch, 'name'));
  const full = textOf(kid(ch, 'desc'));
  const rm = full.match(/\(([A-Z0-9]+-[A-Z0-9]+)\)\s*$/);
  const chapter = { n, desc: rm ? full.slice(0, rm.index).trim() : full, range: rm ? rm[1] : '', sections: [] };
  const notes = notesOf(ch);
  if (notes) chapter.notes = notes;
  const titles = Object.fromEntries(
    kidsOf(kid(ch, 'sectionIndex') || { kids: [] }, 'sectionRef').map((r) => [r.attrs.id, textOf(r)])
  );
  kidsOf(ch, 'section').forEach((s) => {
    const id = s.attrs.id;
    const sfull = textOf(kid(s, 'desc'));
    const desc = titles[id] || sfull.replace(/\s*\([A-Z0-9-]+\)\s*$/, '');
    chapter.sections.push({ id, desc });
    const sec = { ch: n, desc, codes: kidsOf(s, 'diag').map((d) => diagOf(d)) };
    const sn = notesOf(s);
    if (sn) sec.notes = sn;
    sections[id] = sec;
  });
  chapters.push(chapter);
});

const out = { version, built: new Date().toISOString().slice(0, 10), intro, chapters, sections };
const dir = path.join(__dirname, '..', 'data', 'icdcm');
fs.mkdirSync(dir, { recursive: true });
const outFile = path.join(dir, `${version}.json.gz`);
fs.writeFileSync(outFile, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(
  `${chapters.length} chapters, ${Object.keys(sections).length} sections, ${codeCount} codes (${billable} billable without a 7th character) → ${outFile} (${(fs.statSync(outFile).size / 1e6).toFixed(2)} MB)`
);
