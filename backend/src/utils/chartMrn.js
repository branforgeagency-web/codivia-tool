const { CHART_MRN, MRN_LABELS } = require('../config/chartMrn');
const { chartHeader } = require('./chartHeader');
const { escapeRegex } = require('./codeText');

// A chart's MRN is encounter.mrn; the built-in charts only have it in the record ("MRN: I621894").

const formatMrn = (n) => CHART_MRN.prefix + String(n).padStart(CHART_MRN.digits, '0');

// For a sentence: "MRN0000012"; older numbers get the word in front ("MRN I621894").
const mrnLabel = (mrn) => (mrn.startsWith(CHART_MRN.prefix) ? mrn : `MRN ${mrn}`);

const mrnOf = (c) => (c.encounter && c.encounter.mrn) || chartHeader(c.record).mrn || '';

// The same as mrnOf, for an aggregation over charts.
const MRN_EXPR = Object.freeze({
  $cond: [
    { $gt: ['$encounter.mrn', ''] },
    '$encounter.mrn',
    { $let: { vars: { m: { $regexFind: { input: '$record', regex: /^MRN:\s*([^\s]+)/m } } }, in: { $ifNull: [{ $first: '$$m.captures' }, ''] } } },
  ],
});

// $or conditions that find charts by MRN (part of it is enough).
const mrnSearch = (term) => {
  const t = escapeRegex(term);
  return [{ 'encounter.mrn': new RegExp(t, 'i') }, { record: new RegExp(`^MRN:[ \\t]*\\S*${t}`, 'im') }];
};

const eachText = (value, fn) => {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => eachText(v, fn));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, eachText(v, fn)]));
  return value;
};

// Chart fields (from the form) with this MRN: in the banner, and in the text wherever the file's own
// number was written, so a chart never shows two MRNs. Another number (e.g. another hospital's) stays.
const TEXT_FIELDS = ['record', 'documents', 'previousRecords'];
const withMrn = (fields, mrn) => {
  const { mrn: typed, ...encounter } = fields.encounter || {};
  if (!mrn) return { ...fields, encounter: Object.keys(encounter).length ? encounter : undefined };
  const old = [...new Set([typed, chartHeader(fields.record).mrn])].filter((x) => x && x !== mrn && /\d/.test(x));
  const out = { ...fields, encounter: { ...encounter, mrn } };
  if (!old.length) return out;
  // Also "MRN / Acct TR1 / 71" and "Patient ID / MRN P1 / TR1" (face sheets).
  const rx = new RegExp(`((?:${MRN_LABELS.join('|')})(?:[ \\t]*/[ \\t]*[A-Za-z]+)?[ \\t]*[:#]?[ \\t]*(?:[A-Za-z0-9-]+[ \\t]*/[ \\t]*)?)(?:${old.map(escapeRegex).join('|')})(?![A-Za-z0-9-])`, 'gi');
  TEXT_FIELDS.forEach((k) => {
    if (fields[k] !== undefined) out[k] = eachText(fields[k], (s) => s.replace(rx, (m, label) => label + mrn));
  });
  return out;
};

module.exports = { formatMrn, mrnLabel, mrnOf, MRN_EXPR, mrnSearch, withMrn };
