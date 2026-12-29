const express = require('express');
const healthRoute = require('./health.route');
const authRoute = require('./auth.route');
const userRoute = require('./user.route');
const accessRoute = require('./access.route');
const departmentRoute = require('./department.route');
const departmentPoolRoute = require('./departmentPool.route');
const adminDepartmentRoute = require('./adminDepartment.route');
const adminDiseaseRoute = require('./adminDisease.route');
const adminChartRoute = require('./adminChart.route');
const codeRoute = require('./code.route');
const codingGuidelineRoute = require('./codingGuideline.route');
const resumeRoute = require('./resume.route');
const chartResultRoute = require('./chartResult.route');
const certificateRoute = require('./certificate.route');
const myCertificateRoute = require('./myCertificate.route');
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
const adminPackageRoute = require('./adminPackage.route');
const adminCouponRoute = require('./adminCoupon.route');
const adminGuidelineLibraryRoute = require('./adminGuidelineLibrary.route');
const packageRoute = require('./package.route');
const adminPurchaseRoute = require('./adminPurchase.route');
const myPurchaseRoute = require('./myPurchase.route');
const myPickRoute = require('./myPick.route');
const storeRoute = require('./store.route');
const integrationRoute = require('./integration.route');
const websiteRoute = require('./website.route');
const billingRoute = require('./billing.route');

const router = express.Router();

const routes = [
  { path: '/health', route: healthRoute },
  { path: '/auth', route: authRoute },
  { path: '/users', route: userRoute },
  { path: '/access', route: accessRoute },
  { path: '/departments', route: departmentRoute },
  { path: '/department-pools', route: departmentPoolRoute },
  { path: '/admin/departments', route: adminDepartmentRoute },
  { path: '/admin/systems', route: require('./adminSystem.route') },
  { path: '/admin/diseases', route: adminDiseaseRoute },
  { path: '/admin/charts', route: adminChartRoute },
  { path: '/admin/students', route: adminStudentRoute },
  { path: '/admin/uploads', route: chartUploadRoute },
  { path: '/admin/queries', route: adminQueryRoute },
  { path: '/admin/work', route: adminWorkRoute },
  { path: '/admin/audit', route: auditRoute },
  { path: '/admin/auditors', route: adminAuditorRoute },
  { path: '/admin/packages', route: adminPackageRoute },
  { path: '/admin/coupons', route: adminCouponRoute },
  { path: '/admin/guideline-library', route: adminGuidelineLibraryRoute },
  { path: '/admin/purchases', route: adminPurchaseRoute }, // read-only: home site payments
  { path: '/audits', route: chartAuditRoute },
  { path: '/packages', route: packageRoute }, // public: home-page pricing cards
  { path: '/media-upload', route: mediaRoute },
  { path: '/reference', route: referenceRoute },
  { path: '/codes', route: codeRoute },
  { path: '/fees', route: feeRoute },
  { path: '/guidelines', route: codingGuidelineRoute },
  { path: '/resumes', route: resumeRoute },
  { path: '/chart-results', route: chartResultRoute },
  { path: '/certificates', route: certificateRoute },
  { path: '/my-certificates', route: myCertificateRoute }, // files the student uploads (private)
  { path: '/my-charts', route: myChartRoute },
  { path: '/my-progress', route: myProgressRoute },
  { path: '/my-purchases', route: myPurchaseRoute },
  { path: '/my-picks', route: myPickRoute }, // Choose Charts: spend a bought balance
  { path: '/store', route: storeRoute }, // Buy Charts
  { path: '/integration', route: integrationRoute }, // partner portal backend (x-api-key)
  { path: '/website', route: websiteRoute }, // Codivia website's server (x-api-key)
  { path: '/billing', route: billingRoute }, // medical billing workarea (biller role)
];

routes.forEach(({ path, route }) => router.use(path, route));

module.exports = router;
