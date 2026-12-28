const mongoose = require('mongoose');
const { Chart } = require('../models');
const { CHART_MRN } = require('../config/chartMrn');
const { formatMrn, MRN_EXPR, mrnSearch } = require('../utils/chartMrn');
const counterService = require('./counter.service');

// ---------- MRN of uploaded charts ----------

const DUPLICATE_KEY = 11000;
const TRIES = 3;

// The number the next saved chart will get. Only shown: the number is taken when the chart is saved.
const getNext = async () => ({ mrn: formatMrn((await counterService.currentSequence(CHART_MRN.counter)) + 1) });

// Takes the next number and saves the chart with it as one step (a transaction): two admins saving at
// the same moment wait for each other, and a save that fails gives its number back. The counter only
// goes up, so a deleted chart's number never returns. save(mrn, session) must use the session.
const withNextMrn = async (save) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      let out;
      await mongoose.connection.transaction(async (session) => {
        out = await save(formatMrn(await counterService.nextSequence(CHART_MRN.counter, session)), session);
      });
      return out;
    } catch (err) {
      // e.g. another chart took the same place in the department: start again with a clean state.
      if (err.code !== DUPLICATE_KEY || attempt === TRIES) throw err;
    }
  }
};

// Map: chart id → MRN ('' when it has none).
const mrnsOf = async (ids) => {
  const rows = ids.length ? await Chart.aggregate([{ $match: { _id: { $in: ids } } }, { $project: { mrn: MRN_EXPR } }]) : [];
  return new Map(rows.map((r) => [r._id, r.mrn]));
};

// Set of the chart ids (within `match`) whose MRN contains the term.
const idsByMrn = async (term, match) => new Set((await Chart.find({ $and: [match, { $or: mrnSearch(term) }] }).select('_id').lean()).map((c) => c._id));

module.exports = { getNext, withNextMrn, mrnsOf, idsByMrn };
