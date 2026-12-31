/* CODIVIA platform — student dashboard layout: header + sidebar menu + routed page */
import { CertificatePreviewButton } from '../components/certificate/CertificatePreviewButton.jsx';
import { DashboardLayout } from '../components/layout/DashboardLayout.jsx';
import { CERT_THRESHOLD } from '../config/constants.js';
import { STUDENT_NAV } from '../config/navigation.js';
import { useSession } from '../context/SessionContext.jsx';
import { useStudent } from '../context/StudentContext.jsx';
import { PATHS } from '../routes/paths.js';


export function StudentLayout() {
  const { logout } = useSession();
  const {
    session,
    stu,
    stats,
    hasScore,
    codScore,
    certificates,
    certificateLoading,
    certificateError,
    certificatePreview,
  } = useStudent();

  const navItems = STUDENT_NAV.map((item) => {
    if (item.id === 'charts') return { ...item, count: stats.totalWorked };
    if (item.id === 'certificate') {
      return {
        ...item,
        locked: !certificates.length && !certificateLoading && !certificateError && !certificatePreview,
      };
    }
    return item;
  });

  // const headerExtra = (
  //   <span className="who">
  //     {'CODIVIA Score '}
  //     <b>{hasScore ? codScore : '—'}</b>
  //   </span>
  // );

  const sidebarFooter = (
    <>
      <div className="side-score">
        <div className="n" style={hasScore ? null : { fontSize: 26, color: 'var(--muted)' }}>
          {hasScore ? codScore : 'Not yet'}
        </div>
        <div className="l">{hasScore ? 'CODIVIA Score' : 'Score starts after your first chart'}</div>
      </div>
      <div className="side-foot">
        {stu.id}
        <br />
        {'Certificate unlocks at ' + CERT_THRESHOLD + ' charts'}
        <CertificatePreviewButton />
      </div>
    </>
  );

  return (
    <DashboardLayout
      session={session}
      onLogout={logout}
      // headerExtra={headerExtra}
      navItems={navItems}
      profilePath={PATHS.profile}
      sidebarFooter={sidebarFooter}
    />
  );
}
