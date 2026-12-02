const express = require('express');
const healthRoute = require('./health.route');
const authRoute = require('./auth.route');
const userRoute = require('./user.route');
const accessRoute = require('./access.route');
const departmentRoute = require('./department.route');
const departmentPoolRoute = require('./departmentPool.route');
const adminDepartmentRoute = require('./adminDepartment.route');
const adminChartRoute = require('./adminChart.route');
const codeRoute = require('./code.route');
const codingGuidelineRoute = require('./codingGuideline.route');
const resumeRoute = require('./resume.route');
const chartResultRoute = require('./chartResult.route');
const certificateRoute = require('./certificate.route');
const myChartRoute = require('./myChart.route');
const myProgressRoute = require('./myProgress.route');
const adminStudentRoute = require('./adminStudent.route');
const adminQueryRoute = require('./adminQuery.route');
const adminWorkRoute = require('./adminWork.route');
const auditRoute = require('./audit.route');
const chartUploadRoute = require('./chartUpload.route');
const referenceRoute = require('./reference.route');
const mediaRoute = require('./media.route');
const feeRoute = require('./fee.route');
const adminAuditorRoute = require('./adminAuditor.route');
const chartAuditRoute = require('./chartAudit.route');
const shopRoute = require('./shop.route');
const orderRoute = require('./order.route');
const adminShopRoute = require('./adminShop.route');

const router = express.Router();

const routes = [
  { path: '/health', route: healthRoute },
  { path: '/auth', route: authRoute },
  { path: '/users', route: userRoute },
  { path: '/access', route: accessRoute },
  { path: '/departments', route: departmentRoute },
  { path: '/department-pools', route: departmentPoolRoute },
  { path: '/admin/departments', route: adminDepartmentRoute },
  { path: '/admin/charts', route: adminChartRoute },
  { path: '/admin/students', route: adminStudentRoute },
  { path: '/admin/uploads', route: chartUploadRoute },
  { path: '/admin/queries', route: adminQueryRoute },
  { path: '/admin/work', route: adminWorkRoute },
  { path: '/admin/audit', route: auditRoute },
  { path: '/admin/auditors', route: adminAuditorRoute },
  { path: '/admin/shop', route: adminShopRoute },
  { path: '/audits', route: chartAuditRoute },
  { path: '/media-upload', route: mediaRoute },
  { path: '/reference', route: referenceRoute },
  { path: '/codes', route: codeRoute },
  { path: '/fees', route: feeRoute },
  { path: '/guidelines', route: codingGuidelineRoute },
  { path: '/resumes', route: resumeRoute },
  { path: '/chart-results', route: chartResultRoute },
  { path: '/certificates', route: certificateRoute },
  { path: '/my-charts', route: myChartRoute },
  { path: '/my-progress', route: myProgressRoute },
  { path: '/shop', route: shopRoute },
  { path: '/orders', route: orderRoute },
];

routes.forEach(({ path, route }) => router.use(path, route));

module.exports = router;
