const test = require('node:test');
const assert = require('node:assert');
const { S3Client } = require('@aws-sdk/client-s3');
const { StudentCertificate } = require('../src/models');
const service = require('../src/services/studentCertificate.service');
const { STUDENT_CERTIFICATE_LIMITS: L } = require('../src/config/studentCertificates');

// S3 and the database are stubbed.
const ME = { _id: 'a'.repeat(24), role: 'student' };
const file = (originalname, body) => ({ originalname, buffer: Buffer.from(body), size: Buffer.byteLength(body) });
const PDF = '%PDF-1.7 certificate';

const setup = (t, { count = 0, create } = {}) => {
  const sent = [];
  t.mock.method(S3Client.prototype, 'send', async (c) => {
    sent.push([c.constructor.name, c.input.Key]);
    return { Body: 'stream', ContentLength: 3 };
  });
  t.mock.method(StudentCertificate, 'countDocuments', async () => count);
  t.mock.method(StudentCertificate, 'create', create || (async (d) => new StudentCertificate(d)));
  return sent;
};

test('a PDF is stored under its owner; the key and owner never leave the API', async (t) => {
  const sent = setup(t);
  const out = (await service.addCertificate(file('CPC 2026.pdf', PDF), ME)).toJSON();
  assert.match(sent[0][1], new RegExp(`^studentCertificates/${ME._id}/\\d{4}/\\d{2}/[0-9a-f-]{36}-cpc-2026\\.pdf$`));
  assert.deepEqual([out.name, out.mimeType, 'key' in out, 'student' in out], ['CPC 2026.pdf', 'application/pdf', false, false]);
  assert.ok(out.id);
});

test('PNG and JPG are accepted, names in other scripts are kept', async (t) => {
  setup(t);
  const png = { ...file('a.png', ''), buffer: Buffer.from('89504e470d0a1a0a00', 'hex'), size: 9 };
  const jpg = { ...file(Buffer.from('சான்று.JPG').toString('latin1'), ''), buffer: Buffer.from('ffd8ffe0', 'hex'), size: 4 };
  assert.equal((await service.addCertificate(png, ME)).mimeType, 'image/png');
  assert.equal((await service.addCertificate(jpg, ME)).name, 'சான்று.JPG');
});

test('wrong types, renamed files and a full list store nothing', async (t) => {
  let sent = setup(t);
  await assert.rejects(service.addCertificate(file('x.svg', '<svg/>'), ME), /Unsupported/);
  await assert.rejects(service.addCertificate(file('x.pdf', 'MZ program'), ME), /not a real PDF/);
  assert.equal(sent.length, 0);
  t.mock.restoreAll();
  sent = setup(t, { count: L.perStudent });
  await assert.rejects(service.addCertificate(file('x.pdf', PDF), ME), (e) => e.statusCode === 409);
  assert.equal(sent.length, 0);
});

test('if saving fails the stored file is removed', async (t) => {
  const sent = setup(t, { create: async () => { throw new Error('db down'); } });
  await assert.rejects(service.addCertificate(file('x.pdf', PDF), ME), /db down/);
  assert.deepEqual(sent.map(([name]) => name), ['PutObjectCommand', 'DeleteObjectCommand']);
  assert.equal(sent[0][1], sent[1][1]);
});

test('open and delete look only at the student’s own files', async (t) => {
  const sent = setup(t);
  const doc = { key: 'k1', mimeType: 'image/png', deleted: false, async deleteOne() { this.deleted = true; } };
  const find = t.mock.method(StudentCertificate, 'findOne', async (q) => (q._id === 'mine' ? doc : null));
  assert.equal((await service.readCertificate('mine', ME)).contentType, 'image/png');
  await service.deleteCertificate('mine', ME);
  assert.deepEqual([doc.deleted, sent.at(-1)], [true, ['DeleteObjectCommand', 'k1']]);
  await assert.rejects(service.readCertificate('theirs', ME), (e) => e.statusCode === 404);
  await assert.rejects(service.deleteCertificate('theirs', ME), (e) => e.statusCode === 404);
  assert.ok(find.mock.calls.every((c) => c.arguments[0].student === ME._id));
});
