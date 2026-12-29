// Puts the Chart Library Standard (data/chartLibrary.data.js) in place: creates its departments, systems and diseases
// where missing, and archives every other department (Department.archivedAt): hidden with its charts, nothing deleted.
// Safe to run again.
//   npm run seed:library                 (dry run: shows what would happen)
//   npm run seed:library -- --apply
//   npm run seed:library -- --restore    (shows the archived departments again)
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { CHART_LIBRARY } = require('../data/chartLibrary.data');
const { Department, Disease, System } = require('../models');
const { nameKeyOf } = require('../services/disease.service');

const seedLibrary = async ({ apply = false } = {}) => {
  const keys = CHART_LIBRARY.map((d) => d.key);
  const [departments, systems, diseases] = await Promise.all([
    Department.find().select('archivedAt').lean(),
    System.find({ dept: { $in: keys } }).select('dept nameKey').lean(),
    Disease.find({ dept: { $in: keys } }).select('dept nameKey').lean(),
  ]);
  const known = new Set(departments.map((d) => d._id));
  const systemIds = new Map(systems.map((s) => [`${s.dept}|${s.nameKey}`, s._id]));
  const have = new Set(diseases.map((d) => `${d.dept}|${d.nameKey}`));
  const add = { departments: [], systems: [], diseases: [] };
  const rows = CHART_LIBRARY.map(({ key: dept, systems: groups, ...rest }, i) => {
    const row = { dept, name: rest.name, department: known.has(dept) ? 'exists' : 'new', systems: 0, diseases: 0 };
    if (!known.has(dept)) add.departments.push({ _id: dept, ...rest, order: i + 1 });
    Object.entries(groups).forEach(([name, names]) => {
      const key = `${dept}|${nameKeyOf(name)}`;
      if (!systemIds.has(key)) {
        const _id = new mongoose.Types.ObjectId();
        systemIds.set(key, _id);
        add.systems.push({ _id, dept, name, nameKey: nameKeyOf(name) });
        row.systems += 1;
      }
      names
        .filter((disease) => !have.has(`${dept}|${nameKeyOf(disease)}`))
        .forEach((disease) => {
          add.diseases.push({ dept, name: disease, nameKey: nameKeyOf(disease), system: systemIds.get(key) });
          row.diseases += 1;
        });
    });
    return row;
  });
  // Only departments from before the library; one an admin adds later (createdBy set) stays.
  const archive = await Department.distinct('_id', { _id: { $nin: keys }, archivedAt: null, createdBy: null });
  if (apply) {
    await Department.insertMany(add.departments);
    await System.insertMany(add.systems);
    await Disease.insertMany(add.diseases);
    await Department.updateMany({ _id: { $in: archive } }, { $set: { archivedAt: new Date() } });
  }
  return { rows, archive };
};

const restoreDepartments = async () => (await Department.updateMany({ archivedAt: { $ne: null } }, { $set: { archivedAt: null } })).modifiedCount;

const run = async () => {
  const apply = process.argv.includes('--apply');
  await connectDB();
  if (process.argv.includes('--restore')) {
    console.log(`${await restoreDepartments()} departments shown again.`);
  } else {
    const { rows, archive } = await seedLibrary({ apply });
    console.table(rows);
    const sum = (key) => rows.reduce((n, r) => n + r[key], 0);
    console.log(`${rows.filter((r) => r.department === 'new').length} departments, ${sum('systems')} systems and ${sum('diseases')} diseases ${apply ? 'created' : 'would be created'}.`);
    console.log(`${archive.length} departments ${apply ? 'archived' : 'would be archived'}: ${archive.join(', ')}`);
  }
  await mongoose.disconnect();
};

if (require.main === module) {
  run().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { seedLibrary, restoreDepartments };
