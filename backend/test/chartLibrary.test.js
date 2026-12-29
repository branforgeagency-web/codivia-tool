const test = require('node:test');
const assert = require('node:assert/strict');
const { CHART_LIBRARY } = require('../src/data/chartLibrary.data');
const { DISEASE_LIMITS, GENERAL_SYSTEM, SYSTEM_LIMITS } = require('../src/config/diseases');
const { Department } = require('../src/models');
const { nameKeyOf } = require('../src/services/disease.service');

test('chart library: valid departments, names fit, a disease is once per department, "General" is not used', async () => {
  assert.equal(new Set(CHART_LIBRARY.map((d) => d.key)).size, CHART_LIBRARY.length);
  for (const { key, systems, ...rest } of CHART_LIBRARY) {
    await new Department({ _id: key, ...rest, order: 1 }).validate();
    const diseases = Object.values(systems).flat().map(nameKeyOf);
    assert.equal(new Set(diseases).size, diseases.length, key);
    assert.ok(Object.keys(systems).every((s) => s.length <= SYSTEM_LIMITS.name && nameKeyOf(s) !== nameKeyOf(GENERAL_SYSTEM.name)), key);
    assert.ok(diseases.every((d) => d.length <= DISEASE_LIMITS.name), key);
  }
});
