const Joi = require('joi');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { PACKAGE_FILTER_KEYS, PACKAGE_SORT_FIELDS, PACKAGE_STATUSES, PACKAGE_LEVEL_KEYS, PACKAGE_LIMITS: L } = require('../config/packages');
const { objectId } = require('./custom.validation');

const packageId = Joi.string().custom(objectId).required();
const dept = Joi.string()
  .trim()
  .uppercase()
  .pattern(DEPARTMENT_KEY_PATTERN)
  .messages({ 'string.pattern.base': 'Choose a department' });
const text = (max) => Joi.string().trim().max(max).allow('');
const money = (max) => Joi.number().integer().min(0).max(max);

// Shared by create (required fields marked there) and update (any subset).
const fields = {
  name: Joi.string().trim().min(1).max(L.name),
  badge: text(L.badge),
  dept,
  chartCount: Joi.number().integer().min(1).max(L.chartCount),
  level: Joi.string().valid(...PACKAGE_LEVEL_KEYS),
  price: money(L.price),
  mrp: money(L.price).allow(null),
  description: text(L.description),
  highlightNote: text(L.highlightNote),
  features: Joi.array().items(Joi.string().trim().min(1).max(L.feature)).max(L.features),
  accessDays: Joi.number().integer().min(1).max(L.accessDays),
  ctaLabel: text(L.ctaLabel),
  footnote: text(L.footnote),
  featured: Joi.boolean(),
  status: Joi.string().valid(...PACKAGE_STATUSES),
};

// The struck-through price must be above the selling price.
const mrpAbovePrice = (value, helpers) =>
  value.mrp != null && value.price != null && value.mrp <= value.price
    ? helpers.message({ custom: 'Original price must be higher than the selling price' })
    : value;

const getPackages = {
  query: Joi.object({
    status: Joi.string().valid(...PACKAGE_FILTER_KEYS).default('all'),
    dept: dept.allow(''),
    search: Joi.string().trim().max(L.search).allow(''),
    sortBy: Joi.string().valid(...PACKAGE_SORT_FIELDS).default('price'),
    order: Joi.string().valid('asc', 'desc').default('asc'),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(L.maxLimit).default(L.defaultLimit),
  }),
};

const getPackage = { params: Joi.object({ packageId }) };

const createPackage = {
  body: Joi.object({
    ...fields,
    name: fields.name.required(),
    dept: fields.dept.required(),
    chartCount: fields.chartCount.required(),
    level: fields.level.required(),
    price: fields.price.required(),
    accessDays: fields.accessDays.required(),
  }).custom(mrpAbovePrice),
};

const updatePackage = {
  params: Joi.object({ packageId }),
  body: Joi.object(fields).min(1).custom(mrpAbovePrice),
};

const setPackageStatus = {
  params: Joi.object({ packageId }),
  body: Joi.object({ status: fields.status.required() }),
};

const deletePackage = { params: Joi.object({ packageId }) };

// Home page: active packages, optionally one department.
const getPublicPackages = { query: Joi.object({ dept: dept.allow('') }) };
const getPublicDepartmentPackages = { params: Joi.object({ deptId: dept.required() }) };

module.exports = {
  getPackages,
  getPackage,
  createPackage,
  updatePackage,
  setPackageStatus,
  deletePackage,
  getPublicPackages,
  getPublicDepartmentPackages,
};
