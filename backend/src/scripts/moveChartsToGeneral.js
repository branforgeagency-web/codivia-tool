// Puts every chart (and upload) that has no disease into a disease called "General" of its department,
// created when missing. Only the `disease` field is added; nothing else changes, not even updatedAt.
// Safe to run again.   npm run migrate:general-disease            (dry run: counts only)
//                      npm run migrate:general-disease -- --apply
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { GENERAL } = require('../config/diseases');
const { Chart, ChartUpload, Disease } = require('../models');

const WITHOUT = { disease: null };

const moveChartsToGeneral = async ({ apply = false } = {}) => {
  const depts = [...new Set([...(await Chart.distinct('dept', WITHOUT)), ...(await ChartUpload.distinct('dept', WITHOUT))])].sort();
  const rows = [];
  for (const dept of depts) {
    const match = { dept, ...WITHOUT };
    const row = { dept, charts: await Chart.countDocuments(match), uploads: await ChartUpload.countDocuments(match) };
    if (apply) {
      const nameKey = GENERAL.name.toLowerCase();
      const { _id } = await Disease.findOneAndUpdate({ dept, nameKey }, { $setOnInsert: { dept, name: GENERAL.name, nameKey } }, { upsert: true, returnDocument: 'after' }).lean();
      const set = [match, { $set: { disease: _id } }, { timestamps: false }];
      const [charts, uploads] = [await Chart.updateMany(...set), await ChartUpload.updateMany(...set)];
      Object.assign(row, { moved: charts.modifiedCount, movedUploads: uploads.modifiedCount });
    }
    rows.push(row);
  }
  return rows;
};

const run = async () => {
  const apply = process.argv.includes('--apply');
  await connectDB();
  const rows = await moveChartsToGeneral({ apply });
  console.table(rows);
  console.log(`${rows.reduce((n, r) => n + r.charts, 0)} charts in ${rows.length} departments ${apply ? 'moved to' : 'would move to'} "${GENERAL.name}".`);
  await mongoose.disconnect();
};

if (require.main === module) {
  run().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { moveChartsToGeneral };
