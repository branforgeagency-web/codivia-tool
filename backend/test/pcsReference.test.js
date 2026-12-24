const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { pcsReference, guidesFor } = require('../src/utils/pcsReference');
const { pcsBook } = require('../src/utils/pcsTables');

const installed = fs.existsSync(path.join(__dirname, '..', 'src', 'data', 'pcs', 'book-2027.json.gz'));

test('ICD-10-PCS Alphabetic Index: letters, search, see → table, use → key', { skip: !installed }, () => {
  const a = pcsReference('index', { letter: 'A' });
  assert.ok(a.available && a.letters.includes('A') && a.letters.includes('Z'));
  const esoph = a.terms.find((t) => t.t === 'Abdominal esophagus');
  assert.deepStrictEqual([esoph.use, esoph.uk], ['Esophagus, Lower', 'bodyPart']);
  const chole = pcsReference('index', { q: 'cholecystectomy' }).terms[0];
  assert.strictEqual(chole.t, 'Cholecystectomy');
  assert.deepStrictEqual(chole.k.map((k) => [k.see, k.c]), [
    ['Excision, Gallbladder', '0FB4'],
    ['Resection, Gallbladder', '0FT4'],
  ]);
});

test('ICD-10-PCS guidelines: every rule, headings, B3.19 table; tables link their rules', { skip: !installed }, () => {
  const { rules } = pcsReference('guidelines');
  const by = Object.fromEntries(rules.map((r) => [r.id, r]));
  ['A1', 'A11', 'B2.1a', 'B3.1b', 'B3.19', 'B4.8', 'B5.4', 'B6.2', 'C2', 'D1.b', 'E1.b', 'F'].forEach((id) => assert.ok(by[id], id));
  assert.strictEqual(by['B3.8'].h, 'Excision vs. Resection');
  assert.strictEqual(by['B4.7'].h, 'Fingers and toes');
  assert.match(by['B3.1b'].text, /Procedural steps necessary to reach the operative site and close the operative site/);
  assert.strictEqual(by['B3.19'].table.rows.length, 21);
  assert.ok(!rules.some((r) => /\s\d{1,2}$/.test(r.text)), 'no page numbers left in the text');
  assert.ok(guidesFor('0', 'Excision').includes('B3.8'));
  assert.deepStrictEqual(guidesFor('1', 'Delivery'), ['C1', 'C2']);
  assert.ok(pcsBook('0FT').guides.includes('B3.8'));
});

test('ICD-10-PCS definitions, keys and device aggregation', { skip: !installed }, () => {
  const d = pcsReference('definitions', { section: '0' });
  assert.strictEqual(d.sections.length, 16);
  const ops = d.section.axes.find((a) => a.title === 'Operation').terms;
  assert.match(ops.find((t) => t.t === 'Excision').def, /portion of a body part/);
  const body = pcsReference('bodyPart').rows;
  assert.deepStrictEqual(body.find((r) => r.term === 'Abdominal esophagus').use, ['Esophagus, Lower']);
  assert.ok(pcsReference('device').rows.length > 100);
  assert.ok(pcsReference('substance').rows.length > 10);
  const agg = pcsReference('aggregation').rows;
  assert.ok(agg.some((r) => r.device === 'Autologous Arterial Tissue' && r.parent.v === '7'));
});
