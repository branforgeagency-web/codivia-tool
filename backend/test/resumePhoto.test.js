const test = require('node:test');
const assert = require('node:assert');
const { S3Client } = require('@aws-sdk/client-s3');
const { Resume } = require('../src/models');
const resumeService = require('../src/services/resume.service');
const { updateResume } = require('../src/validations/resume.validation');

// S3 and the database are stubbed.
const ME = { _id: 'a'.repeat(24), role: 'student' };
const mine = (n) => `resumePhotos/${ME._id}/2026/12/${n}.jpg`;
const theirs = `resumePhotos/${'b'.repeat(24)}/2026/12/x.jpg`;

const setup = (t, photo, usedElsewhere = null) => {
  const sent = [];
  t.mock.method(S3Client.prototype, 'send', async (c) => {
    sent.push([c.constructor.name, c.input.Key]);
    return {};
  });
  const doc = { owner: ME._id, photo, saves: 0, set(v) { Object.assign(this, v); }, async save() { this.saves += 1; } };
  t.mock.method(Resume, 'findOne', async () => doc);
  t.mock.method(Resume, 'exists', async () => usedElsewhere);
  return { doc, sent };
};

test('an uploaded photo is stored under its owner and no public link is returned', async (t) => {
  const { sent } = setup(t, '');
  const out = await resumeService.uploadPhoto({ originalname: 'photo.jpg', size: 3, buffer: Buffer.from('abc') }, ME);
  assert.match(out.key, new RegExp(`^resumePhotos/${ME._id}/\\d{4}/\\d{2}/[0-9a-f-]{36}-photo\\.jpg$`));
  assert.deepEqual([sent.length, 'url' in out], [1, false]);
  assert.equal(updateResume.body.validate({ photo: out.key }).error, undefined);
  await assert.rejects(resumeService.uploadPhoto({ originalname: 'cv.svg', size: 3, buffer: Buffer.from('abc') }, ME), /Unsupported/);
});

test('replacing, removing and deleting drop the old file; other edits keep it', async (t) => {
  const { doc, sent } = setup(t, mine(1));
  await resumeService.updateResume('r', { name: 'A', photo: mine(1) }, ME);
  assert.equal(sent.length, 0);
  await resumeService.updateResume('r', { photo: mine(2) }, ME);
  await resumeService.updateResume('r', { photo: '' }, ME);
  doc.photo = mine(3);
  await resumeService.deleteResume('r', ME);
  assert.deepEqual(sent, [1, 2, 3].map((n) => ['DeleteObjectCommand', mine(n)]));
});

test('a photo another resume still uses is kept', async (t) => {
  const { sent } = setup(t, mine(1), { _id: 'other' });
  await resumeService.updateResume('r', { photo: '' }, ME);
  assert.equal(sent.length, 0);
});

test("someone else's photo or a made-up link is refused and nothing is saved", async (t) => {
  const { doc, sent } = setup(t, '');
  await assert.rejects(resumeService.updateResume('r', { photo: theirs }, ME), (e) => e.statusCode === 400);
  assert.deepEqual([doc.saves, sent.length], [0, 0]);
  for (const photo of ['https://evil.example/x.jpg', `charts/2026/12/x.pdf`, `resumePhotos/${ME._id}/../${'b'.repeat(24)}/x.jpg`]) {
    assert.ok(updateResume.body.validate({ photo }).error, photo);
  }
  assert.equal(updateResume.body.validate({ photo: 'data:image/jpeg;base64,abc' }).error, undefined);
});
