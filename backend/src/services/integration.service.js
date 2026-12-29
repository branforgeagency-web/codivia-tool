const crypto = require('crypto');
const { Chart, ChartResult, SsoTicket, User } = require('../models');
const { ROLES } = require('../config/roles');
const { INTEGRATION } = require('../config/integration');
const config = require('../config/config');
const userService = require('./user.service');
const tokenService = require('./token.service');
const { chartDiseases } = require('./disease.service');
const { getMyProgress } = require('./myProgress.service');
const { getStudentAllocations, setStudentAllocations } = require('./adminStudent.service');
const { sha256 } = require('../utils/hash');
const { verifyPassword } = require('../utils/password');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

const LINKED = (externalId) => ({ externalSource: INTEGRATION.source, externalId: String(externalId), deletedAt: null });
const notLinked = () => new ApiError(httpStatus.NOT_FOUND, 'This student is not linked to Codivia yet');

const linkView = (u, created = false) => ({
  externalId: u.externalId,
  uid: String(u._id),
  codiviaId: u.studentId,
  name: u.name,
  email: u.email,
  status: u.status,
  created,
});

const findLinked = async (externalId) => {
  const user = await User.findOne(LINKED(externalId));
  if (!user) throw notLinked();
  return user;
};

// Create or link the partner's student. Order: already linked → an unlinked student account with
// the same email (the student signed up on their own) → a new account (placeholder email when the
// student has none or the email belongs to someone else). Name / phone are refreshed each call.
const linkStudent = async ({ externalId, name, email, phone }) => {
  const id = String(externalId);
  let user = await User.findOne(LINKED(id));
  if (!user && email) {
    const byEmail = await User.findOne({ email: email.trim().toLowerCase(), deletedAt: null });
    if (byEmail && byEmail.role === ROLES.STUDENT && !byEmail.externalId) {
      byEmail.externalSource = INTEGRATION.source;
      byEmail.externalId = id;
      user = await byEmail.save();
    }
  }
  if (user) {
    const changes = {};
    if (name && name !== user.name) changes.name = name;
    // Keep the login email the same as the portal's (when no other Codivia account uses it).
    const wantEmail = email ? email.trim().toLowerCase() : '';
    if (wantEmail && wantEmail !== user.email && !(await User.isEmailTaken(wantEmail, user._id))) changes.email = wantEmail;
    if (phone && !user.phone) changes.phone = phone;
    if (Object.keys(changes).length) {
      Object.assign(user, changes);
      await user.save();
    }
    return linkView(user);
  }

  const wanted = email ? email.trim().toLowerCase() : '';
  const useEmail = wanted && !(await User.isEmailTaken(wanted)) ? wanted : INTEGRATION.placeholderEmail(id);
  const created = await userService.createUser({
    name: name || `Student ${id}`,
    email: useEmail,
    phone: phone || null,
    organization: 'ThoughtFlows Academy',
    // Never used: linked students sign in with the one-click link (they can still reset it).
    password: `${crypto.randomBytes(24).toString('base64url')}aA1!`,
    role: ROLES.STUDENT,
  });
  created.externalSource = INTEGRATION.source;
  created.externalId = id;
  await created.save();
  return linkView(created, true);
};

const createSsoTicket = async (externalId) => {
  const user = await findLinked(externalId);
  if (!user.isActive()) throw new ApiError(httpStatus.FORBIDDEN, 'This Codivia account is disabled');
  const ticket = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + INTEGRATION.ssoTicketSeconds * 1000);
  await SsoTicket.create({ ticketHash: sha256(ticket), user: user._id, expiresAt });
  const appUrl = config.email.appUrl;
  return { ticket, expiresAt, url: appUrl ? `${appUrl}/sign-in?sso=${encodeURIComponent(ticket)}` : null };
};

// Public: the Codivia frontend trades the ticket for a normal session (same tokens as /auth/login).
const exchangeSsoTicket = async (ticket, meta) => {
  const now = new Date();
  const used = await SsoTicket.findOneAndUpdate(
    { ticketHash: sha256(String(ticket)), usedAt: null, expiresAt: { $gt: now } },
    { usedAt: now },
    { returnDocument: 'after' }
  );
  if (!used) throw new ApiError(httpStatus.UNAUTHORIZED, 'This sign-in link has expired. Open Codivia again from your portal.');
  const user = await userService.getUserById(used.user);
  if (!user || !user.isActive()) throw new ApiError(httpStatus.FORBIDDEN, 'Your account is disabled. Contact an administrator.');
  await User.updateOne({ _id: user._id }, { lastLoginAt: now });
  const tokens = await tokenService.generateAuthTokens(user, meta);
  return { user, tokens };
};

const resultView = (r, chart, diseaseName) => ({
  chart: r.chart,
  title: chart?.title || r.chart,
  difficulty: chart?.difficulty || null,
  disease: diseaseName || null,
  dept: r.dept,
  accuracy: r.accuracy,
  correct: r.correct,
  total: r.total,
  at: r.at,
  attempt: r.attempt || 1,
  audited: Boolean(r.audit),
  auditVerdict: r.audit?.verdict || null,
  auditFeedback: r.audit?.feedback || null,
  auditorName: r.audit?.auditorName || null,
  auditRequested: Boolean(r.auditRequestedAt),
  // No missed / wrong codes: students never see their errors before the audit (CLAUDE.md §6);
  // the issues reach them only as the auditor's findings.
});

const getStudentProgress = async (externalId) => {
  const user = await findLinked(externalId);
  const [progress, rows, audited] = await Promise.all([
    getMyProgress(user),
    ChartResult.find({ student: user._id })
      .select('chart dept accuracy correct total at attempt audit auditRequestedAt')
      .sort({ at: -1 })
      .limit(INTEGRATION.recentResults)
      .lean(),
    ChartResult.countDocuments({ student: user._id, audit: { $exists: true, $ne: null } }),
  ]);
  const charts = await Chart.find({ _id: { $in: rows.map((r) => r.chart) } }).select('title difficulty').lean();
  const diseases = await chartDiseases(rows.map((r) => r.chart));
  const chartOf = new Map(charts.map((c) => [c._id, c]));
  return {
    student: linkView(user),
    summary: { ...progress.summary, audited },
    productivity: progress.productivity,
    departments: progress.results,
    recent: rows.map((r) => resultView(r, chartOf.get(r.chart), diseases.get(r.chart))),
  };
};

// Totals for many students at once (trainer / head dashboards). Unlinked ids are simply missing.
const getBatchProgress = async (externalIds) => {
  const ids = [...new Set(externalIds.map(String))].slice(0, INTEGRATION.batchMax);
  const users = await User.find({ externalSource: INTEGRATION.source, externalId: { $in: ids }, deletedAt: null })
    .select('externalId studentId name status lastLoginAt')
    .lean();
  if (!users.length) return { results: {} };
  const rows = await ChartResult.aggregate([
    { $match: { student: { $in: users.map((u) => u._id) } } },
    {
      $group: {
        _id: '$student',
        worked: { $sum: 1 },
        avg: { $avg: '$accuracy' },
        audited: { $sum: { $cond: [{ $ifNull: ['$audit', false] }, 1, 0] } },
        lastAt: { $max: '$at' },
        depts: { $addToSet: '$dept' },
      },
    },
  ]);
  const byUser = new Map(rows.map((r) => [String(r._id), r]));
  const results = {};
  users.forEach((u) => {
    const r = byUser.get(String(u._id));
    results[u.externalId] = {
      codiviaId: u.studentId,
      status: u.status,
      lastLoginAt: u.lastLoginAt,
      worked: r?.worked || 0,
      avg: r ? Math.round(r.avg) : 0,
      audited: r?.audited || 0,
      lastAt: r?.lastAt || null,
      depts: r?.depts || [],
    };
  });
  return { results };
};

// Departments with chart counts + this student's current ranges only (no other students' data).
const getAllocations = async (externalId) => {
  const user = await findLinked(externalId);
  const data = await getStudentAllocations(user._id);
  return {
    student: linkView(user),
    levels: data.levels,
    balance: data.balance, // bought + free charts: { total, picked, left, free }
    departments: data.departments.map(({ key, name, icon, group, pool, pools, diseases, range, bought, free }) => ({ key, name, icon, group, pool, pools, diseases, range, bought, free })),
  };
};

const setAllocations = async (externalId, depts) => {
  const user = await findLinked(externalId);
  return setStudentAllocations(user._id, depts);
};

// The portal student sets their own Codivia password (they sign in with email + password inside the
// portal). Ends every open Codivia session of this account.
const setPassword = async (externalId, password) => {
  const user = await findLinked(externalId);
  user.password = password;
  await user.save();
  await tokenService.revokeUserTokens(user._id);
  return linkView(user);
};

// Portal login = Codivia login: the portal sends the password the student just signed in with.
// No password policy here (the portal owns the credentials). Unchanged password = nothing to do,
// so open Codivia sessions stay signed in.
const syncPassword = async (externalId, password) => {
  const user = await User.findOne(LINKED(externalId)).select('+password');
  if (!user) throw notLinked();
  if (await verifyPassword(password, user.password)) return { ...linkView(user), changed: false };
  user.password = password;
  await user.save();
  await tokenService.revokeUserTokens(user._id);
  return { ...linkView(user), changed: true };
};

module.exports = { syncPassword, setPassword, linkStudent, createSsoTicket, exchangeSsoTicket, getStudentProgress, getBatchProgress, getAllocations, setAllocations };
