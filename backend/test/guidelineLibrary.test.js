const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const { S3Client } = require('@aws-sdk/client-s3');
const { GuidelineFolder } = require('../src/models');
const service = require('../src/services/guidelineLibrary.service');

// S3 and the model are stubbed; files are real temp files, as multer's disk storage leaves them.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gl-test-'));
const diskFile = (name, body) => {
  const p = path.join(dir, Math.random().toString(16).slice(2));
  fs.writeFileSync(p, body);
  return { originalname: name, path: p, size: Buffer.byteLength(body) };
};
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const folderDoc = (files = []) => ({ _id: new mongoose.Types.ObjectId(), set: 'cpt', name: 'Modifiers', files, toObject() { return this; } });

test('addFiles stores the good PDFs and reports each bad file without stopping the rest', async (t) => {
  const folder = folderDoc();
  const sent = [];
  t.mock.method(S3Client.prototype, 'send', async (cmd) => {
    sent.push(cmd.input);
    if (cmd.input.Body.resume) for await (const chunk of cmd.input.Body) void chunk; // read it, or the temp file is gone before it opens
    return {};
  });
  t.mock.method(GuidelineFolder, 'findById', async () => folder);
  t.mock.method(GuidelineFolder, 'findByIdAndUpdate', (id, update) => ({
    lean: async () => ({ ...folder, files: update.$push.files.$each.map((f) => ({ ...f, _id: new mongoose.Types.ObjectId() })) }),
  }));

  const out = await service.addFiles(String(folder._id), [
    diskFile('Modifier 25.pdf', '%PDF-1.7 real'),
    diskFile('renamed.pdf', 'PK zip file, not a pdf'),
    diskFile('notes.docx', '%PDF-'),
  ]);

  assert.deepStrictEqual(out.results.map((r) => r.ok), [true, false, false]);
  assert.match(out.results[1].error, /Not a PDF/);
  assert.match(out.results[2].error, /Only PDF/);
  assert.strictEqual(out.uploaded, 1);
  assert.strictEqual(out.failed, 2);
  assert.strictEqual(sent.length, 1);
  assert.match(sent[0].Key, /^guidelineFiles\/\d{4}\/\d{2}\/.+-modifier-25\.pdf$/);
  assert.strictEqual(out.results[0].file.name, 'Modifier 25.pdf');
  assert.ok(!('key' in out.results[0].file), 'storage keys are never returned');
  assert.strictEqual(out.folder.fileCount, 1);
});

test('addFiles refuses a batch that would overfill the folder, before storing anything', async (t) => {
  const { GUIDELINE_LIBRARY_LIMITS: L } = require('../src/config/guidelineLibrary');
  const full = folderDoc(Array.from({ length: L.filesPerFolder }, () => ({ name: 'x.pdf', key: 'k', size: 1 })));
  const send = t.mock.method(S3Client.prototype, 'send', async () => ({}));
  t.mock.method(GuidelineFolder, 'findById', async () => full);
  await assert.rejects(service.addFiles(String(full._id), [diskFile('a.pdf', '%PDF-')]), (e) => e.statusCode === 409);
  assert.strictEqual(send.mock.callCount(), 0);
});

test('removeFiles pulls only the selected files of the folder and deletes them from storage', async (t) => {
  const keep = { _id: new mongoose.Types.ObjectId(), name: 'keep.pdf', key: 'k1', size: 1 };
  const drop = { _id: new mongoose.Types.ObjectId(), name: 'drop.pdf', key: 'k2', size: 1 };
  const folder = folderDoc([keep, drop]);
  const deleted = [];
  t.mock.method(S3Client.prototype, 'send', async (cmd) => {
    deleted.push(cmd.input.Key);
    return {};
  });
  t.mock.method(GuidelineFolder, 'findById', async () => folder);
  let pulled;
  t.mock.method(GuidelineFolder, 'findByIdAndUpdate', (id, update) => {
    pulled = update.$pull.files._id.$in.map(String);
    return { lean: async () => ({ ...folder, files: [keep] }) };
  });
  const out = await service.removeFiles(String(folder._id), [String(drop._id), String(new mongoose.Types.ObjectId())]);
  assert.deepStrictEqual(pulled, [String(drop._id)]);
  assert.deepStrictEqual(deleted, ['k2']);
  assert.deepStrictEqual(out.removed.map((f) => f.name), ['drop.pdf']);
  assert.strictEqual(out.folder.fileCount, 1);
});
