import { RouteLoading } from '../components/ui/RouteLoading.jsx';
import { ErrorBoundary } from '../components/ui/ErrorBoundary.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
/* CODIVIA platform — routes per role. Pages are lazy-loaded: each one is downloaded
   the first time its route is opened. */
import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';
import { StudentProvider } from '../context/StudentContext.jsx';
import { AdminLayout } from '../layouts/AdminLayout.jsx';
import { AuditorLayout } from '../layouts/AuditorLayout.jsx';
import { BillerLayout } from '../layouts/BillerLayout.jsx';
import { StudentLayout } from '../layouts/StudentLayout.jsx';
import { PATHS, deptQueuePath } from './paths.js';

// student pages
const Dashboard = lazy(() => import('../pages/student/Dashboard.jsx'));
const MyCharts = lazy(() => import('../pages/student/MyCharts.jsx'));
const MyPurchases = lazy(() => import('../pages/student/MyPurchases.jsx'));
const ChooseCharts = lazy(() => import('../pages/student/ChooseCharts.jsx'));
const DeptQueue = lazy(() => import('../pages/student/DeptQueue.jsx'));
const StudentAuditReport = lazy(() => import('../pages/student/AuditReportPage.jsx'));
const Coder = lazy(() => import('../pages/student/workspace/WorkspacePage.jsx'));
const Progress = lazy(() => import('../pages/student/Progress.jsx'));
const CodeSearch = lazy(() => import('../pages/student/CodeSearch.jsx'));
const CodingGuidelines = lazy(() => import('../pages/student/CodingGuidelines.jsx'));
const DrugReference = lazy(() => import('../pages/student/DrugReference.jsx'));
const Certificate = lazy(() => import('../pages/student/CertificatePage.jsx'));
const MyCertificates = lazy(() => import('../pages/student/MyCertificates.jsx'));
const ResumeBuilder = lazy(() => import('../pages/student/resume/ResumeBuilder.jsx'));
const MyProfile = lazy(() => import('../pages/student/MyProfile.jsx'));
// admin pages
const AdminOverview = lazy(() => import('../pages/admin/Overview.jsx'));
const AdminDepartments = lazy(() => import('../pages/admin/Departments.jsx'));
const AdminCharts = lazy(() => import('../pages/admin/Charts.jsx'));
const AdminStudents = lazy(() => import('../pages/admin/Students.jsx'));
const AdminUpload = lazy(() => import('../pages/admin/Upload.jsx'));
const AdminBulkUpload = lazy(() => import('../pages/admin/BulkUpload.jsx'));
const AdminQueries = lazy(() => import('../pages/admin/Queries.jsx'));
const AdminActivity = lazy(() => import('../pages/admin/Activity.jsx'));
const AdminAudit = lazy(() => import('../pages/admin/AuditLog.jsx'));
const AdminPackages = lazy(() => import('../pages/admin/packages/Packages.jsx'));
// const AdminCoupons = lazy(() => import('../pages/admin/coupons/Coupons.jsx'));
const AdminGuidelineLibrary = lazy(() => import('../pages/admin/guidelines/GuidelineLibrary.jsx'));
const AdminPurchases = lazy(() => import('../pages/admin/Purchases.jsx'));

// auditor pages (code search / guidelines / drug reference are the students' pages)
const AuditorDashboard = lazy(() => import('../pages/auditor/AuditStation.jsx'));
const AuditQueue = lazy(() => import('../pages/auditor/AuditQueue.jsx'));
const AuditorStudents = lazy(() => import('../pages/auditor/AuditorStudents.jsx'));
const AuditReview = lazy(() => import('../pages/auditor/AuditReview.jsx'));
const AuditorReportPage = lazy(() => import('../pages/auditor/AuditReportPage.jsx'));

// medical billing pages (own folder: pages/billing), for billers = students with billing access
const BillingDashboard = lazy(() => import('../pages/billing/dashboard/BillingDashboard.jsx'));
const BillingPurchases = lazy(() => import('../pages/billing/purchases/BillingPurchases.jsx'));
const BillingCertificate = lazy(() => import('../pages/billing/certificate/BillingCertificate.jsx'));
const BillingClaims = lazy(() => import('../pages/billing/claims/ClaimsList.jsx'));
const BillingWorkarea = lazy(() => import('../pages/billing/workarea/BillingWorkarea.jsx'));
const BillingClaimEdit = lazy(() => import('../pages/billing/claim-edit/ClaimEdit.jsx'));

// Where a student lands on "/" (or an old /app.html link). Old query links still work:
//   ?view=findcode -> Code Search,  ?dept=CARDIO -> that department's chart queue
function StudentHome() {
  const { session } = useSession();
  const { search } = useLocation();
  const stu = session.user;
  const p = new URLSearchParams(search);
  if (p.get('view') === 'findcode') return <Navigate to={PATHS.codeSearch} replace />;
  const d = p.get('dept');
  if (d && stu.depts && stu.depts[d] != null) {
    return <Navigate to={deptQueuePath(d)} replace />;
  }
  return <Navigate to={PATHS.dashboard} replace />;
}

function StudentRoutes() {
  return (
    <Routes>
      <Route element={<StudentProvider />}>
        <Route element={<StudentLayout />}>
          <Route path={PATHS.dashboard} element={<Dashboard />} />
          <Route path={PATHS.charts} element={<MyCharts />} />
          <Route path={PATHS.chooseCharts} element={<ChooseCharts />} />
          <Route path={PATHS.buyCharts} element={<ChooseCharts tab="buy" />} />
          <Route path={PATHS.charts + '/:dept'} element={<DeptQueue />} />
          <Route path={PATHS.charts + '/:dept/:chartId/report'} element={<StudentAuditReport />} />
          <Route path={PATHS.progress} element={<Progress />} />
          <Route path={PATHS.codeSearch} element={<CodeSearch />} />
        <Route path={PATHS.codeSearch + '/:set/:tool?'} element={<CodeSearch />} />
          <Route path={PATHS.guidelines} element={<CodingGuidelines />} />
          <Route path={PATHS.drugReference} element={<DrugReference />} />
          <Route path={PATHS.certificate} element={<Certificate />} />
          <Route path={PATHS.myCertificates} element={<MyCertificates />} />
          <Route path={PATHS.myPurchases} element={<MyPurchases />} />
          <Route path={PATHS.myPurchasesBuy} element={<MyPurchases tab="buy" />} />
          <Route path={PATHS.resume} element={<ResumeBuilder />} />
          <Route path={PATHS.profile} element={<MyProfile />} />
        </Route>
        <Route path={PATHS.charts + '/:dept/:chartId'} element={<Coder />} />
        <Route path="*" element={<StudentHome />} />
      </Route>
    </Routes>
  );
}

// Medical biller: billing screens only. Any coding address opens the billing dashboard.
function BillerRoutes() {
  return (
    <Routes>
      <Route element={<StudentProvider />}>
        <Route element={<BillerLayout />}>
          <Route path={PATHS.dashboard} element={<BillingDashboard />} />
          <Route path={PATHS.billingClaims} element={<BillingClaims />} />
          <Route path={PATHS.myPurchases} element={<BillingPurchases />} />
          <Route path={PATHS.certificate} element={<BillingCertificate />} />
          <Route path={PATHS.myCertificates} element={<MyCertificates />} />
          <Route path={PATHS.profile} element={<MyProfile billing />} />
        </Route>
        <Route path={PATHS.billingClaims + '/:accountId'} element={<BillingWorkarea />} />
        <Route path={PATHS.billingClaims + '/:accountId/claim/:invoice'} element={<BillingClaimEdit />} />
        <Route path="*" element={<Navigate to={PATHS.dashboard} replace />} />
      </Route>
    </Routes>
  );
}

function AdminRoutes() {
  return (
    <Routes>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to={PATHS.adminOverview} replace />} />
        <Route path="overview" element={<AdminOverview />} />
        <Route path="departments" element={<AdminDepartments />} />
        <Route path="charts" element={<AdminCharts />} />
        <Route path="students" element={<AdminStudents />} />
        <Route path="upload" element={<AdminUpload />} />
        <Route path="bulk-upload" element={<AdminBulkUpload />} />
        <Route path="queries" element={<AdminQueries />} />
        <Route path="activity" element={<AdminActivity />} />
        <Route path="audit" element={<AdminAudit />} />
        <Route path="packages" element={<AdminPackages />} />
        {/* <Route path="coupons" element={<AdminCoupons />} /> hidden for now, see config/navigation.js */}
        <Route path="purchases" element={<AdminPurchases />} />
        <Route path="guideline-library" element={<AdminGuidelineLibrary />} />
      </Route>
      <Route path="*" element={<Navigate to={PATHS.adminOverview} replace />} />
    </Routes>
  );
}

function AuditorRoutes() {
  return (
    <Routes>
      <Route element={<AuditorLayout />}>
        <Route path={PATHS.auditorDashboard} element={<AuditorDashboard />} />
        <Route path={PATHS.auditorQueue} element={<AuditQueue />} />
        <Route path={PATHS.auditorStudents} element={<AuditorStudents />} />
        <Route path="/auditor/review/:studentId/:chartId" element={<AuditReview />} />
        <Route path="/auditor/report/:studentId/:chartId" element={<AuditorReportPage />} />
        <Route path={PATHS.codeSearch} element={<CodeSearch />} />
          <Route path={PATHS.codeSearch + '/:set/:tool?'} element={<CodeSearch />} />
        <Route path={PATHS.guidelines} element={<CodingGuidelines />} />
        <Route path={PATHS.drugReference} element={<DrugReference />} />
      </Route>
      <Route path="*" element={<Navigate to={PATHS.auditorDashboard} replace />} />
    </Routes>
  );
}

// A crash or a failed page download is contained to the page: the error boundary resets when the
// user opens another page, so the rest of the app keeps working.
export function AppRoutes() {
  const { session } = useSession();
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<RouteLoading />}>
        {session.role === 'student' && (session.user.billingAccess ? <BillerRoutes /> : <StudentRoutes />)}
        {session.role === 'admin' && <AdminRoutes />}
        {session.role === 'auditor' && <AuditorRoutes />}
        {!['student', 'admin', 'auditor'].includes(session.role) && (
          <ErrorState title="No workspace for this account" message={`Your account role (${session.role}) has no pages yet. Contact your administrator.`} />
        )}
      </Suspense>
    </ErrorBoundary>
  );
}
