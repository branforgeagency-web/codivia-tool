// The auditor's worksheet: every item the student worked on (codes, ticks, abstract, accepted claim
// edits, notes) next to the answer key, plus every answer-key item the student missed. Grouped by
// coding step in workspace order (config/auditors.js AUDIT_SECTIONS). Each item has a stable `key`
// that the auditor marks Agree (ChartAudit.reviewed) or attaches a finding to (findings[].item).
//
// sub   = ChartResult.submission ({ dx, lines, pcs, drg, disp, decision, comment, notified, draft })
// sheet = the student's workspace draft (noneSteps, abs, emTime, ptGrid, acks, notes, descriptions)

const { AUDIT_SECTIONS, AUDIT_CODE_PATTERNS, AUDIT_FIELD_LABELS: F, AUDIT_VALUE_LABELS } = require('../config/auditors');
const { DX_CLASS_LABELS } = require('../config/encounter');

const norm = (s) => String(s || '').toUpperCase().replace(/[\s.]/g, '');
const EM = new RegExp(AUDIT_CODE_PATTERNS.em);
const HCPCS = new RegExp(AUDIT_CODE_PATTERNS.hcpcs);
const DX_TYPES = ['PDx', 'SDx', 'Dx'];
const LINE_TYPES = ['CPT', 'HCPCS'];
const ABS_FIELDS = ['admitType', 'admitSrc', 'admitDx', 'disp', 'attending'];

const lineKind = (code, type) => (type === 'HCPCS' || HCPCS.test(norm(code)) ? 'hcpcs' : EM.test(norm(code)) ? 'em' : 'cpt');
const valueLabel = (field, v) => ((AUDIT_VALUE_LABELS[field] || {})[String(v)] || String(v));
const has = (v) => v != null && String(v).trim() !== '';
const join = (parts) => parts.filter(Boolean).join(' · ');
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const keyCode = (k) => ({ code: k.code, desc: k.desc || '', why: k.why || '' });

// Stable item keys: "<section>:<code>", with "#2", "#3" … for a code entered more than once.
const keyMaker = () => {
  const seen = new Map();
  return (section, id) => {
    const base = `${section}:${norm(id) || id}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return (n > 1 ? `${base}#${n}` : base).slice(0, 300);
  };
};

const buildAuditItems = ({ chart = {}, profile = {}, sub = {}, sheet = {} }) => {
  const key = chart.answerKey || [];
  const meta = chart.keyMeta || {};
  const draft = sheet || {};
  const none = new Set(draft.noneSteps || []);
  const descOf = (list, code) => ((list || []).find((x) => norm(x.code) === norm(code)) || {}).desc || '';
  const makeKey = keyMaker();
  const out = Object.fromEntries(AUDIT_SECTIONS.map((s) => [s.key, []]));
  const findingOf = Object.fromEntries(AUDIT_SECTIONS.map((s) => [s.key, s.finding || 'other']));
  // finding = the finding type the auditor's "Flag" starts with.
  const push = (section, id, student, answer, state, notes) =>
    out[section].push({
      key: makeKey(section, id),
      student: student || null,
      answer: answer || null,
      state,
      notes: notes || [],
      finding: state === 'missed' ? 'missing' : state === 'extra' ? 'unsupported' : findingOf[section],
    });

  // ---- charge lines: E/M, CPT, HCPCS ----
  const lines = (sub.lines || []).filter((l) => l && l.code);
  const lineKey = key.filter((k) => LINE_TYPES.includes(k.type));
  const usedLineKey = new Set();
  lines.forEach((l) => {
    const k = lineKey.find((x) => !usedLineKey.has(x) && norm(x.code) === norm(l.code));
    if (k) usedLineKey.add(k);
    push(lineKind(l.code, k && k.type), l.code, { code: l.code, desc: descOf(draft.lines, l.code) }, k && keyCode(k), k ? 'ok' : 'extra');
  });
  lineKey.filter((k) => !usedLineKey.has(k)).forEach((k) => push(lineKind(k.code, k.type), k.code, null, keyCode(k), 'missed'));

  // ---- diagnoses, in the student's sequence ----
  const dx = (sub.dx || []).filter((d) => d && d.code);
  const dxKey = key.filter((k) => DX_TYPES.includes(k.type));
  const pKey = dxKey.find((k) => k.type === 'PDx') || dxKey[0];
  const firstLabel = DX_CLASS_LABELS[profile.firstListed] || 'First-listed diagnosis';
  dx.forEach((d, i) => {
    const k = dxKey.find((x) => norm(x.code) === norm(d.code));
    const notes = [];
    if (k && k === pKey && i !== 0) notes.push(`Key: ${firstLabel.toLowerCase()} — sequenced #${i + 1}`);
    if (k && k !== pKey && i === 0 && pKey) notes.push(`Key: secondary diagnosis — the ${firstLabel.toLowerCase()} is ${pKey.code}`);
    if (k && profile.facilityIP && k.poa && (d.poa || '') !== k.poa) notes.push(`POA ${d.poa || 'blank'} → key ${k.poa}`);
    const student = { code: d.code, desc: descOf(draft.dx, d.code), detail: join([`#${i + 1}`, DX_CLASS_LABELS[d.cls], profile.facilityIP && d.poa && `POA ${d.poa}`]) };
    const answer = k && { ...keyCode(k), detail: join([k === pKey ? firstLabel : DX_CLASS_LABELS.secondary, profile.facilityIP && k.poa && `POA ${k.poa}`]) };
    push('dx', d.code, student, answer, !k ? 'extra' : notes.length ? 'diff' : 'ok', notes);
  });
  dxKey.filter((k) => !dx.some((d) => norm(d.code) === norm(k.code))).forEach((k) => push('dx', k.code, null, keyCode(k), 'missed'));

  // ---- ICD-10-PCS ----
  const pcs = (sub.pcs || []).filter(Boolean);
  const pcsKey = key.filter((k) => k.type === 'PCS');
  pcs.forEach((c) => {
    const k = pcsKey.find((x) => norm(x.code) === norm(c));
    push('pcs', c, { code: c, desc: descOf(draft.pcs, c) }, k && keyCode(k), k ? 'ok' : 'extra');
  });
  pcsKey.filter((k) => !pcs.some((c) => norm(c) === norm(k.code))).forEach((k) => push('pcs', k.code, null, keyCode(k), 'missed'));

  // ---- modifiers, units and diagnosis pointers, one row per charge line ----
  lines.forEach((l) => {
    const k = lineKey.find((x) => norm(x.code) === norm(l.code));
    const mods = (l.mods || []).filter(Boolean);
    const ptrs = l.ptrs || [];
    const student = { code: l.code, detail: join([`Modifiers ${mods.join(', ') || 'none'}`, `${l.units || 1} unit(s)`, `Dx ${ptrs.join(', ') || 'none'}`]) };
    const notes = [];
    if (k && k.mods && !sameSet(mods.map(norm), k.mods.filter(Boolean).map(norm))) notes.push(`Modifiers → key ${k.mods.filter(Boolean).join(', ') || 'none'}`);
    if (k && k.units != null && Number(l.units || 1) !== Number(k.units)) notes.push(`Units → key ${k.units}`);
    if (k && k.ptrs && !(norm(ptrs[0]) === norm(k.ptrs[0]) && sameSet(ptrs.map(norm), k.ptrs.map(norm)))) notes.push(`Dx pointers → key ${k.ptrs.join(', ')}`);
    const graded = k && (k.mods || k.units != null || k.ptrs);
    const answer = graded && { code: k.code, detail: join([k.mods && `Modifiers ${k.mods.filter(Boolean).join(', ') || 'none'}`, k.units != null && `${k.units} unit(s)`, k.ptrs && `Dx ${k.ptrs.join(', ')}`]) };
    push('mods', l.code, student, answer, !graded ? 'info' : notes.length ? 'diff' : 'ok', notes);
  });
  key.filter((k) => k.type === 'MOD').forEach((k) => {
    const on = lines.find((l) => (l.mods || []).map(norm).includes(norm(k.code)));
    push('mods', 'MOD-' + k.code, on && { code: k.code, detail: `on ${on.code}` }, keyCode(k), on ? 'ok' : 'missed');
  });

  // ---- abstract (inpatient facility) and MS-DRG ----
  ABS_FIELDS.forEach((f) => {
    const mine = f === 'disp' ? sub.disp || (draft.abs || {}).disp : (draft.abs || {})[f];
    const want = meta[f];
    if (!has(mine) && !has(want)) return;
    push('abs', f, has(mine) && { label: F[f], text: mine }, has(want) && { label: F[f], text: want, why: meta[f + 'Why'] || '' },
      !has(want) ? 'info' : String(mine || '') === String(want) ? 'ok' : has(mine) ? 'diff' : 'missed');
  });
  const drgKey = key.find((k) => k.type === 'DRG');
  if (has(sub.drg) || drgKey) {
    const mine = String(sub.drg || '').split(' — ')[0].trim();
    push('drg', 'drg', has(sub.drg) && { label: F.drg, text: sub.drg }, drgKey && { label: F.drg, text: `${drgKey.code} — ${drgKey.desc || ''}`, why: drgKey.why || '' },
      !drgKey ? 'info' : mine === drgKey.code ? 'ok' : has(mine) ? 'diff' : 'missed');
  }

  // ---- denial decision ----
  if (chart.workType === 'denial') {
    if (has(sub.decision) || has(meta.decision)) {
      push('decision', 'decision', has(sub.decision) && { label: F.decision, text: valueLabel('decision', sub.decision) },
        has(meta.decision) && { label: F.decision, text: valueLabel('decision', meta.decision), why: meta.decisionWhy || '' },
        !has(meta.decision) ? 'info' : sub.decision === meta.decision ? 'ok' : has(sub.decision) ? 'diff' : 'missed');
    }
    if (has(sub.comment)) push('decision', 'comment', { label: F.comment, text: sub.comment }, null, 'info');
    if (sub.decision === 'correct') push('decision', 'notified', { label: F.notified, text: valueLabel('notified', !!sub.notified) }, null, sub.notified ? 'info' : 'diff');
  }

  // ---- E/M details, accepted claim edits, notes ----
  const hasLines = !profile.facilityIP;
  if (hasLines && has(draft.ptGrid) && (lines.length || out.em.length)) push('claim', 'ptGrid', { label: F.ptGrid, text: valueLabel('ptGrid', draft.ptGrid) }, null, 'info');
  if (hasLines && has(draft.emTime)) push('claim', 'emTime', { label: F.emTime, text: draft.emTime }, null, 'info');
  (draft.acks || []).forEach((a) => {
    const [, title, msg] = String(a).split('|');
    push('claim', 'ack-' + a, { label: F.ack, text: title || a, desc: msg || '' }, null, 'info');
  });
  if (has(draft.notes)) push('claim', 'notes', { label: F.notes, text: draft.notes }, null, 'info');

  // ---- "None at this visit" ticks ----
  AUDIT_SECTIONS.filter((s) => s.step && none.has(s.step)).forEach((s) => {
    const keyHas = out[s.key].some((it) => it.answer && it.answer.code);
    push(s.key, 'none', { label: F.none, text: F.none }, keyHas ? { text: 'The key has codes here' } : { text: F.none }, keyHas ? 'diff' : 'none');
  });

  // No answer key: nothing to compare with, so the student's rows are shown for review, not as errors.
  if (!key.length) {
    AUDIT_SECTIONS.forEach((s) =>
      out[s.key].forEach((it) => {
        if (it.state === 'extra') Object.assign(it, { state: 'info', finding: findingOf[s.key] });
        else if (it.state === 'none') Object.assign(it, { state: 'info', answer: null });
      })
    );
  }

  const applies = (s) => !s.when || (s.when === 'lines' ? hasLines : s.when === 'facility' ? !!profile.facilityIP : chart.workType === 'denial');
  return AUDIT_SECTIONS.filter((s) => applies(s) || out[s.key].length).map((s) => ({
    key: s.key,
    label: s.label,
    none: Boolean(s.step && none.has(s.step)),
    items: out[s.key],
  }));
};

// Item keys the auditor has not yet marked Agree or attached a finding to.
const unreviewedItems = (sections, reviewed = [], findings = []) => {
  const done = new Set([...reviewed, ...findings.map((f) => f.item).filter(Boolean)]);
  return sections.flatMap((s) => s.items.map((i) => i.key)).filter((k) => !done.has(k));
};

module.exports = { buildAuditItems, unreviewedItems };
