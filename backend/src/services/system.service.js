const { Allocation, Department, Disease, System } = require('../models');
const { GENERAL_SYSTEM, SYSTEM_ERRORS } = require('../config/diseases');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');
const { fill } = require('../utils/text');
const { cleanName, nameKeyOf, systemKeyOf } = require('./disease.service');

// ---------- Systems: department → system → disease → difficulty → charts ----------
// They are listed with the diseases (listDiseases in disease.service.js).

const DUPLICATE_KEY = 11000;
const nameError = (status, message) => new ApiError(status, message, [{ field: 'name', message }]);
const findSystem = async (id) => {
  const system = await System.findById(id);
  if (!system) throw new ApiError(httpStatus.NOT_FOUND, SYSTEM_ERRORS.notFound);
  return system;
};
const deptNameOf = async (dept) => {
  const found = await Department.findById(dept).select('name').lean();
  if (!found) throw new ApiError(httpStatus.NOT_FOUND, 'Department not found');
  return found.name;
};

const save = async (system, name, actor) => {
  const deptName = await deptNameOf(system.dept);
  system.set({ name: cleanName(name), nameKey: nameKeyOf(name), updatedBy: actor._id });
  // "General" already means "diseases without a system".
  if (system.nameKey === nameKeyOf(GENERAL_SYSTEM.name)) throw nameError(httpStatus.BAD_REQUEST, fill(SYSTEM_ERRORS.reserved, { name: GENERAL_SYSTEM.name }));
  try {
    await system.save();
  } catch (err) {
    if (err.code !== DUPLICATE_KEY) throw err;
    throw nameError(httpStatus.CONFLICT, fill(SYSTEM_ERRORS.exists, { dept: deptName, name: system.name }));
  }
  return { id: String(system._id), dept: system.dept, deptName, name: system.name };
};

const createSystem = ({ dept, name }, actor) => save(new System({ dept, createdBy: actor._id }), name, actor);

const renameSystem = async (id, name, actor) => {
  const system = await findSystem(id);
  const before = system.name;
  return { ...(await save(system, name, actor)), before };
};

// Only an empty system can go. Allocations made for it cover no charts: they go too.
const deleteSystem = async (id) => {
  const system = await findSystem(id);
  const n = await Disease.countDocuments({ system: id });
  if (n) throw new ApiError(httpStatus.CONFLICT, fill(SYSTEM_ERRORS.inUse, { name: system.name, n }));
  await System.deleteOne({ _id: id });
  await Allocation.deleteMany({ dept: system.dept, disease: systemKeyOf(id) });
  return { id: String(id), dept: system.dept, name: system.name };
};

module.exports = { createSystem, renameSystem, deleteSystem };
