const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { Chart, ChartResult, ChartUpload, ChartWork } = require('../models');
const { removeFromPool } = require('../services/chartUpload.service');

// Uploaded charts that no upload points to: left in the pool by a publish whose upload then failed to
// save (fixed in chartUpload.service publishAndSave). Charts a student has drafted or submitted are
// kept and listed for review.
//
// Dry run by default (prints what it would do). Pass --apply to delete.
//   npm run cleanup:orphan-charts            (report)
//   npm run cleanup:orphan-charts -- --apply (delete)

const run = async ({ apply }) => {
  const linked = new Set((await ChartUpload.distinct('chart')).filter(Boolean));
  const orphans = (await Chart.find({ source: 'upload' }).select('_id dept title position').sort({ dept: 1, position: -1 }).lean()).filter(
    (c) => !linked.has(c._id)
  );
  if (!orphans.length) return console.log('No orphan uploaded charts.');
  for (const c of orphans) {
    const used = (await ChartResult.exists({ chart: c._id })) || (await ChartWork.exists({ chart: c._id }));
    const label = `${c._id}  ${c.title || ''}`;
    if (used) console.log(`KEEP    ${label}  (a student has worked on it)`);
    else if (!apply) console.log(`WOULD DELETE  ${label}`);
    else {
      await removeFromPool(c._id); // highest position first, so the next one's position is still right
      console.log(`DELETED ${label}`);
    }
  }
  if (!apply) console.log('\nDry run. Re-run with --apply to delete.');
};

(async () => {
  let exitCode = 0;
  try {
    await connectDB();
    await run({ apply: process.argv.includes('--apply') });
  } catch (err) {
    console.error(err);
    exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
  process.exit(exitCode);
})();
