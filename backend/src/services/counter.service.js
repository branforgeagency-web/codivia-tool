const { Counter } = require('../models');

// Atomic, so two sign-ups at the same moment never get the same number. With a session the number is
// only used up if that transaction succeeds.
const nextSequence = async (name, session = null) => {
  const counter = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session }
  );
  return counter.seq;
};

// The last number given out (0 = none yet).
const currentSequence = async (name) => ((await Counter.findById(name).lean()) || { seq: 0 }).seq;

module.exports = { nextSequence, currentSequence };
