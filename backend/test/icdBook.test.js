const test = require('node:test');
const assert = require('node:assert');
const icdBook = require('../src/utils/icdBook');

test('ICD-10-CM book: contents, section tree, 7th character and billable flags', () => {
  const c = icdBook.contents();
  assert.ok(c.available);
  assert.strictEqual(c.chapters.length, 22);
  assert.strictEqual(c.chapters[18].range, 'S00-T88');

  const s = icdBook.section('S70-S79');
  assert.strictEqual(s.chapter.n, '19');
  const s70 = s.codes.find((n) => n.c === 'S70');
  assert.deepStrictEqual(s70.s7.def.map(([ch]) => ch), ['A', 'D', 'S']);
  const s7001 = s70.k[0].k.find((n) => n.c === 'S70.01');
  assert.strictEqual(s7001.x7, 1); // needs a 7th character, so not billable as is

  const a00 = icdBook.section('A00-A09').codes[0];
  assert.strictEqual(a00.k[0].b, 1);
  assert.ok(!a00.b); // header
});

test('ICD-10-CM book: find a code (any format) → its section and deepest book code', () => {
  assert.deepStrictEqual(icdBook.find('s72001a'), { section: 'S70-S79', chapter: '19', code: 'S72.001' });
  assert.deepStrictEqual(icdBook.find('T63.0-'), { section: 'T51-T65', chapter: '19', code: 'T63.0' });
  assert.strictEqual(icdBook.find('ZZZ'), null);
  assert.strictEqual(icdBook.section('ZZZ-ZZZ'), null);
});

test('ICD-10-PCS book: sections → body systems → operations → one table', () => {
  const { pcsBook } = require('../src/utils/pcsTables');
  const root = pcsBook('');
  assert.ok(root.items.find((i) => i.code === '0' && i.label === 'Medical and Surgical'));
  const ops = pcsBook('0S');
  assert.strictEqual(ops.axis, 'Operation');
  assert.ok(ops.items.find((i) => i.code === 'R' && i.def));
  const t = pcsBook('0sr');
  assert.deepStrictEqual(t.columns, ['Body Part', 'Approach', 'Device', 'Qualifier']);
  assert.strictEqual(t.path[2].label, 'Replacement');
  assert.ok(t.rows.length > 0 && t.rows[0].length === 4);
  assert.strictEqual(pcsBook('0ZZ'), null);
});

test('ICD-10-CM builder: chapter → section → category → characters → 7th character', () => {
  const s = icdBook.buildStep;
  assert.strictEqual(s('').step, 'chapter');
  assert.strictEqual(s('ch:19').step, 'section');
  assert.strictEqual(s('sec:S70-S79').options[0].code, 'S70');
  assert.strictEqual(s('S70.0').step, 'code');
  const seventh = s('S70.01');
  assert.strictEqual(seventh.step, 'seventh');
  assert.deepStrictEqual(seventh.options.map((o) => o.code), ['S70.01XA', 'S70.01XD', 'S70.01XS']);
  const done = s('s70.01xa');
  assert.strictEqual(done.step, 'done');
  assert.strictEqual(done.result.code, 'S70.01XA');
  assert.strictEqual(done.result.desc, 'Contusion of right hip, initial encounter');
  assert.strictEqual(seventh.pos, '7');
  assert.strictEqual(seventh.axis, 'Episode of care');
  assert.strictEqual(s('S70.0').axis, 'Laterality');
  assert.deepStrictEqual(s('S70.0').options.find((o) => o.code === 'S70.01').hi, ['right']);
  // code structure: S70 · 0 · 1 · X · A
  assert.deepStrictEqual(done.chars.map((c) => [c.pos, c.ch, c.axis]), [
    ['1-3', 'S70', 'Category'],
    ['4', '0', 'Detail'],
    ['5', '1', 'Laterality'],
    ['6', 'X', 'Placeholder'],
    ['7', 'A', 'Episode of care'],
  ]);
  assert.deepStrictEqual(done.result.alternatives.map((o) => o.code), ['S70.01XD', 'S70.01XS']);
  assert.ok(done.result.notes.some((g) => g.kind === 'ex2' && g.items.some((i) => i.from === 'S70-S79')));
  assert.strictEqual(s('T07').options[0].code, 'T07.XXXA'); // placeholder X up to the 6th character
  assert.strictEqual(s('E11.9').result.code, 'E11.9'); // billable without a 7th character
  assert.deepStrictEqual(s('E11.9').path.map((p) => p.kind), ['chapter', 'section', 'code', 'code']);
  assert.strictEqual(s('S70.01XZ'), null); // not a valid 7th character
  assert.strictEqual(s('Q99Z9'), null);
  assert.strictEqual(s('ch:99'), null);
});

test('ICD-10-CM builder code report: CC/MCC, MDC + DRGs, Medicare Code Editor flags', () => {
  const facts = (c) => icdBook.buildStep(c).result.facts;
  const e119 = facts('E11.9');
  if (!e119) return; // MS-DRG data not installed
  assert.strictEqual(e119.severity.label, 'non-CC');
  assert.strictEqual(e119.principal[0].mdc, '10');
  assert.ok(e119.principal[0].drgs.some((d) => d.drg === '639'));
  assert.ok(facts('G63').flags.some((f) => f.key === 'manifestation'));
  assert.ok(['CC', 'MCC'].includes(facts('I50.21').severity.label));
});
