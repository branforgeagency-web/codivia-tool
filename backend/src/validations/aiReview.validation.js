const Joi = require('joi');
const { CHART_ID_PATTERN } = require('../config/certificates');
const { DEPARTMENT_KEY_PATTERN } = require('../config/departments');
const { objectId } = require('./custom.validation');

const chartId = Joi.string().trim().uppercase().pattern(CHART_ID_PATTERN).required();

// Student: /my-charts/:deptKey/charts/:chartId/ai-reviews (no body: the server builds everything).
const myParams = Joi.object({ deptKey: Joi.string().trim().uppercase().pattern(DEPARTMENT_KEY_PATTERN).required(), chartId });
const getMyReviews = { params: myParams };
const runMyReview = { params: myParams };

// Auditor: /audits/:studentId/:chartId/ai-reviews
const getForAuditor = { params: Joi.object({ studentId: Joi.string().custom(objectId).required(), chartId }) };

module.exports = { getMyReviews, runMyReview, getForAuditor };
