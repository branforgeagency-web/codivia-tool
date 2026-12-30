const { Allocation, Chart, Department, PurchaseGrant, User } = require('../models');
const { ACCOUNT_EMAILS } = require('../config/emails');
const { DAY } = require('../utils/purchaseExpiry');
const { countLevels } = require('./allocation.service');
const { diseaseNames } = require('./disease.service');
const { mrnsOf } = require('./chartMrn.service');
const { buildAccess } = require('./studentAccess.service');
const { chartsOf, deptsOf, grantsOf, isGrantOpen, isPicks, syncGrants } = require('./purchaseGrant.service');
const { emailEnabled, packEndingEmail } = require('../email');

// ---------- "Your package ends soon" emails (config/emails.js packEnding: 7 days and 1 day before) ----------
// Checked every hour while the server runs (index.js). A check that was missed (server asleep) is made up
// on the next one. Each step is claimed on the pack first (PurchaseGrant.reminded), so it goes out once,
// also with several servers.

const sameTime = (a, b) => Boolean(a && b) && +new Date(a) === +new Date(b);

// Pure. The reminder due now for one pack (days before the end), or null. A pack shorter than a step skips
// it (a 7-day pack gets no "7 days left" email on the day it is bought); a new end date starts again.
const reminderDue = (g, now = new Date(), steps = ACCOUNT_EMAILS.packEnding.days) => {
  if (g.free || !g.expiresAt || !isGrantOpen(g, now)) return null;
  const left = new Date(g.expiresAt) - now;
  const step = Math.min(...steps.filter((d) => left <= d * DAY));
  if (!Number.isFinite(step)) return null;
  if (g.paidAt && new Date(g.expiresAt) - new Date(g.paidAt) <= step * DAY) return null;
  return g.reminded && sameTime(g.reminded.expiresAt, g.expiresAt) && g.reminded.days <= step ? null : step;
};

// The pack's charts that lock when it ends: not the ones another pack or the admin allocation keeps open.
const chartsThatLock = async (g) => {
  const at = new Date(g.expiresAt);
  const depts = deptsOf(g);
  const [grants, allocations, levels] = await Promise.all([
    grantsOf(g.student),
    Allocation.find({ student: g.student, dept: { $in: depts } }).select('dept start end level disease').lean(),
    countLevels(depts),
  ]);
  const own = new Set(chartsOf(g).map((c) => c.chart));
  const perDept = await Promise.all(
    depts.map((dept) =>
      buildAccess({ dept, allocation: allocations.find((a) => a.dept === dept), grants: grants.filter((x) => deptsOf(x).includes(dept)), levels, now: at })
    )
  );
  return perDept.flatMap((acc) => acc.locked.map((c) => c._id)).filter((id) => own.has(id));
};

const describe = async (ids) => {
  const charts = await Chart.find({ _id: { $in: ids } }).select('dept difficulty disease').sort({ dept: 1, position: 1 }).lean();
  const [departments, diseases, mrns] = await Promise.all([
    Department.find({ _id: { $in: [...new Set(charts.map((c) => c.dept))] } }).select('name').lean(),
    diseaseNames(charts.map((c) => c.disease)),
    mrnsOf(ids),
  ]);
  const nameOf = new Map(departments.map((d) => [d._id, d.name]));
  return { mrns, charts: charts.map((c) => ({ id: c._id, deptName: nameOf.get(c.dept) || c.dept, diseaseName: diseases.get(String(c.disease)) || '', difficulty: c.difficulty })) };
};

const remind = async (id, now) => {
  const g = await PurchaseGrant.findById(id).lean(); // fresh: the sync may have changed the end date
  const days = g && reminderDue(g, now);
  if (!days) return false;
  const { modifiedCount } = await PurchaseGrant.updateOne(
    { _id: id, expiresAt: g.expiresAt, revokedAt: null, $nor: [{ 'reminded.expiresAt': g.expiresAt, 'reminded.days': { $lte: days } }] },
    { $set: { reminded: { days, expiresAt: g.expiresAt } } }
  );
  if (!modifiedCount) return false; // another server is sending it
  const [ids, user] = await Promise.all([chartsThatLock(g), User.exists({ _id: g.student, deletedAt: null })]);
  const unchosen = isPicks(g) ? Math.max(0, g.chartCount - chartsOf(g).length) : 0;
  if (!user || (!ids.length && !unchosen)) return false; // nothing changes for the student
  const r = await packEndingEmail(g.student, { pack: g, unchosen, ...(await describe(ids)) });
  return !(r.failed || r.skipped);
};

const sendPackReminders = async (now = new Date()) => {
  const { enabled, days } = ACCOUNT_EMAILS.packEnding;
  if (!enabled || !emailEnabled()) return 0;
  const ending = { free: { $ne: true }, revokedAt: null, expiresAt: { $gt: now, $lte: new Date(+now + Math.max(...days) * DAY) } };
  const due = (await PurchaseGrant.find(ending).select('student free paidAt expiresAt revokedAt reminded').lean()).filter((g) => reminderDue(g, now));
  let sent = 0;
  for (const g of due) {
    try {
      await syncGrants({ _id: g.student }); // a refund or a new end date since the last visit
      if (await remind(g._id, now)) sent += 1;
    } catch (e) {
      console.warn(`[email] pack ending ${g._id}: ${e.message}`);
    }
  }
  return sent;
};

// Starts the hourly check; returns stop().
const startPackReminders = () => {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const sent = await sendPackReminders();
      if (sent) console.log(`[email] ${sent} package reminder(s) sent`);
    } catch (e) {
      console.warn(`[email] package reminders: ${e.message}`);
    } finally {
      running = false;
    }
  };
  const { everyMinutes } = ACCOUNT_EMAILS.packEnding;
  const first = setTimeout(run, 60 * 1000);
  const timer = setInterval(run, everyMinutes * 60 * 1000);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
};

module.exports = { reminderDue, chartsThatLock, sendPackReminders, startPackReminders };
