const { BULK_UPLOAD: B } = require('../config/bulkUpload');
const { UPLOAD_LIMITS, CASE_LIMITS } = require('../config/chartUploads');
const { readChartText } = require('./readChartText');

// One file with many patients' charts → one { record, fields } per patient (config/bulkUpload.js says how).

const clip = (s, max = CASE_LIMITS.short) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, max);
const shape = (s) => s.replace(/\d+/g, '0');

// ---------- where each chart starts ----------

// The start line for a page-headed file is the top of its page, when most pages open with that same line.
const withPageHeader = (lines, at) => {
  const { page } = lines[at];
  let top = at;
  while (top > 0 && lines[top - 1].page === page) top -= 1;
  if (top === at || at - top > B.pageHeaderLines) return at;
  const firsts = lines.filter((l, i) => i === 0 || lines[i - 1].page !== l.page).map((l) => shape(l.text));
  const same = firsts.filter((t) => t === shape(lines[top].text)).length;
  return same > 1 && same * 2 >= firsts.length ? top : at;
};

const startsByHeading = (lines) => {
  for (const { re, numbered } of B.starts) {
    let last = 0;
    const at = [];
    lines.forEach(({ text }, i) => {
      const m = text.trim().match(re);
      if (!m) return;
      if (numbered) {
        if (Number(m[1]) !== last + 1 && at.length) return;
        last = Number(m[1]);
      }
      at.push(i);
    });
    if (at.length > 1) return [...new Set(at.map((i) => withPageHeader(lines, i)))];
  }
  return [];
};

const idOf = (text) => ((text.match(B.idPattern) || [])[1] || '').toUpperCase();

// No heading known: a new chart starts on the page (or, without pages, the line) where the patient ID changes.
const startsById = (lines, paged) => {
  const at = [];
  let cur = '';
  let top = 0;
  lines.forEach((l, i) => {
    if (i && lines[i - 1].page !== l.page) top = i;
    const id = idOf(l.text);
    if (!id || id === cur) return;
    cur = id;
    at.push(paged ? top : i);
  });
  return at.length > 1 ? [...new Set(at)] : [];
};

const idsIn = (lines) => [...new Set(lines.map((l) => idOf(l.text)).filter(Boolean))];

// Lines printed on every page of a chart (hospital, patient banner) are kept once, at the top.
const dropPageHeaders = (lines) => {
  const pages = [];
  lines.forEach((l, i) => {
    if (!i || lines[i - 1].page !== l.page) pages.push([]);
    pages[pages.length - 1].push(l.text);
  });
  if (pages.length < 2) return { header: [], body: pages.flat() };
  const shortest = Math.min(...pages.map((p) => p.length));
  let head = 0;
  while (head < shortest && pages.every((p) => p[head] === pages[0][head])) head += 1;
  let tail = 0;
  while (tail < shortest - head && pages.every((p) => p[p.length - 1 - tail] === pages[0][pages[0].length - 1 - tail])) tail += 1;
  const header = [...pages[0].slice(0, head), ...pages[0].slice(pages[0].length - tail)];
  return { header, body: pages.flatMap((p) => p.slice(head, p.length - tail)) };
};

// ---------- what the chart says ----------

const LABELS = Object.keys(B.faceSheet).sort((a, b) => b.length - a.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const LABEL = new RegExp(`(?:^|\\s)(${LABELS.map(esc).join('|')})(?=\\s|:|$)\\s*:?`, 'g');
const LABEL_KEY = new Map(LABELS.map((l) => [l.toLowerCase(), l]));
const labelAt = (m) => LABEL_KEY.get(m[1].replace(/\s+/g, ' ').toLowerCase());

// The lines at the top that open with a label: { label: value }.
const faceSheetOf = (body) => {
  const out = {};
  let started = false;
  for (const line of body.slice(0, 40)) {
    if (B.starts.some(({ re }) => re.test(line.trim()))) continue; // the heading ("Patient Demographics") is not a patient name
    const hits = [...line.matchAll(LABEL)];
    if (!hits.length || hits[0].index !== 0) {
      if (started) break;
    } else {
      started = true;
      hits.forEach((m, i) => {
        const value = clip(line.slice(m.index + m[0].length, i + 1 < hits.length ? hits[i + 1].index : undefined), 300);
        const label = labelAt(m);
        if (value && !(label in out)) out[label] = value;
      });
    }
  }
  return Object.keys(out).length >= B.faceSheetMin ? out : null;
};

const sexOf = (s) => (/^\s*f(?:emale)?\b/i.test(s) ? 'F' : /^\s*m(?:ale)?\b/i.test(s) ? 'M' : '');
// "29 y" → 29; babies ("8 mo", "3 wk", "10 days") → 0.
const ageOf = (s) => {
  const m = String(s).match(/^\s*(\d{1,3})\s*(mo|m\b|w|d)?/i);
  return m ? (m[2] ? 0 : Number(m[1])) : null;
};

// Face sheet → { patient, encounter } with only what was found.
const readFaceSheet = (sheet) => {
  const patient = { details: {} };
  const encounter = {};
  const special = {
    name: (v) => (patient.name = clip(v, UPLOAD_LIMITS.patientName)),
    age: (v) => (patient.age = ageOf(v)),
    sex: (v) => (patient.sex = sexOf(v)),
    ageSex: ([a, s]) => { patient.age = ageOf(a); patient.sex = sexOf(s || ''); },
    dobAgeSex: (v) => { patient.details.dob = v.slice(0, -2).join('/'); patient.age = ageOf(v[v.length - 2] || ''); patient.sex = sexOf(v[v.length - 1]); },
    raceEthnicity: ([r, e]) => { patient.details.race = r; if (e) patient.details.ethnicity = e; },
    mrn: (v) => (encounter.mrn = v.split(' ')[0]),
    mrnAcct: ([m, a]) => { encounter.mrn = m; if (a) encounter.acct = a; },
    ids: (v) => (encounter.mrn = v[v.length - 1]),
  };
  const lists = ['ageSex', 'dobAgeSex', 'raceEthnicity', 'mrnAcct', 'ids'];
  Object.entries(sheet).forEach(([label, value]) => {
    const to = B.faceSheet[label];
    if (!to) return;
    if (special[to]) special[to](lists.includes(to) ? value.split(/\s+\/\s+/).map((x) => x.trim()) : value);
    else if (to.startsWith('details.')) patient.details[to.slice(8)] = value;
    else encounter[to.slice(10)] = clip(value);
  });
  return { patient, encounter };
};

// The text after a heading: on its own line, or the next line.
const under = (lines, re) => {
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].trim().match(re);
    if (m) {
      const v = (m[1] || lines[i + 1] || '').trim();
      if (v) return v;
    }
  }
  return '';
};
const firstMatch = (lines, re) => {
  for (const l of lines) {
    const m = l.match(re);
    if (m) return m[1];
  }
  return '';
};

// Empty values out, so only what the file states is sent on.
const prune = (v) => {
  if (Array.isArray(v)) {
    const list = v.map(prune).filter((x) => x !== undefined);
    return list.length ? list : undefined;
  }
  if (v && typeof v === 'object') {
    const o = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, prune(x)]).filter(([, x]) => x !== undefined));
    return Object.keys(o).length ? o : undefined;
  }
  return v === '' || v === null ? undefined : v;
};

// → { encounterType, from }: `from` is the line that says so. Nothing recognised: { encounterType: '' }.
const visitOf = (lines) => {
  const all = lines.map((l) => l.trim());
  for (const l of all) {
    const m = l.match(B.visit.stated);
    if (m) return { encounterType: B.visit.statedIP.test(m[1]) ? 'IP' : 'OP', from: clip(l, 80) };
  }
  for (const type of ['IP', 'OP']) {
    const from = all.find((l) => B.visit[type].test(l));
    if (from) return { encounterType: type, from: clip(from, 80) };
  }
  return { encounterType: '', from: '' };
};

const readOne = (part) => {
  const { header, body } = dropPageHeaders(part);
  const text = [...header, ...body].join('\n').trim();
  const { record, fields: f, found } = readChartText(text, { departments: [] });
  const sheet = faceSheetOf(body);
  const { patient, encounter } = sheet ? readFaceSheet(sheet) : { patient: { ...f.patient, sex: found.includes('Sex') ? f.patient.sex : '', age: f.patient.age === '' ? null : Number(f.patient.age) }, encounter: { ...f.encounter } };
  const set = (k, v) => !encounter[k] && v && (encounter[k] = clip(v));
  const flat = body.join(' ');
  if (sheet) {
    // The note says it better than the face sheet's short word.
    const disp = under(body.slice(1).filter((l) => !(l.match(LABEL) && l.includes(sheet.Disposition || '\0'))), B.disposition);
    if (disp) encounter.disposition = clip(disp);
    set('allergy', (flat.match(B.allergy) || [])[1] || (B.noAllergy.test(flat) ? 'NKDA' : ''));
    set('acuity', (flat.match(B.acuity) || [])[1]);
    set('provider', firstMatch(body, B.provider));
    set('arrival', firstMatch([...header, ...body], B.arrival));
    set('dos', (encounter.arrival || '').split(' ')[0]);
    set('facility', header.find((l) => B.facility.test(l)));
  }
  const title = clip(f.title || (B.impressions.map((re) => under(body, re)).find(Boolean) || '').replace(/^\s*(?:\d+[.)]|[-•*])\s*/, ''), UPLOAD_LIMITS.title);

  const w = B.warnings;
  const warnings = [!title && w.title, !patient.name && w.name, patient.age == null && w.age, !patient.sex && w.sex, idsIn(part).length > 1 && w.mixed, record.length < B.shortText && w.short].filter(Boolean);
  // The site's own format states it; otherwise the chart's text tells.
  const stated = found.includes('Encounter type');
  const visit = stated ? { encounterType: f.encounterType, from: 'Encounter Type' } : visitOf([...header, ...body]);
  if (!visit.encounterType) warnings.push(w.visit);
  const { dept, difficulty, workType, original, denial, keyMeta, ...rest } = f;
  const fields = prune({
    ...rest,
    title,
    patient,
    encounter,
    workType,
    ...(workType !== 'code' ? { original } : {}),
    ...(workType === 'denial' ? { denial } : {}),
    ...(f.answerKey.length ? { keyMeta } : {}),
    encounterType: visit.encounterType,
    billingType: stated ? f.billingType : visit.encounterType === 'IP' ? 'facility' : '',
  });
  return { patientId: idsIn(part)[0] || '', record, fields, warnings, visitFrom: visit.from, admitted: B.admitted.test(encounter.disposition || '') };
};

/** pages: the file's text, one string per page (one string for a file without pages). → { charts, skipped } */
const splitCharts = (pages) => {
  const lines = pages.flatMap((p, page) => p.split('\n').filter((t) => t.trim()).map((text) => ({ text, page })));
  let starts = startsByHeading(lines);
  if (!starts.length) starts = startsById(lines, pages.length > 1);
  if (!starts.length) starts = [0];
  let parts = starts.map((at, i) => lines.slice(at, starts[i + 1]));
  // The same patient again (a second face sheet): one chart.
  parts = parts.reduce((out, part) => {
    const prev = out[out.length - 1];
    const id = idsIn(part)[0];
    if (prev && id && idsIn(prev)[0] === id) prev.push(...part);
    else out.push([...part]);
    return out;
  }, []);
  const skipped = lines.slice(0, starts[0]).map((l) => l.text).join('\n'); // a cover page: shown, never dropped silently
  return { charts: parts.map(readOne).filter((c) => c.record.trim()), skipped };
};

module.exports = { splitCharts };
