const { aiReviewService: s } = require('../services');
const httpStatus = require('../utils/httpStatus');

// Student: AI analysis history of one chart + whether the button works now.
const getMyReviews = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getMyReviews(req.user, req.params.deptKey, req.params.chartId));
};

// Student: run one AI analysis of the latest submission (waits for the AI; ~10–60 s).
const runMyReview = async (req, res) => {
  res.status(httpStatus.CREATED).json(await s.runMyReview(req.user, req.params.deptKey, req.params.chartId));
};

// Auditor: the student's AI runs on that chart (read only).
const getForAuditor = async (req, res) => {
  res.status(httpStatus.OK).json(await s.getReviewsForAuditor(req.user, req.params.studentId, req.params.chartId));
};

module.exports = { getMyReviews, runMyReview, getForAuditor };
