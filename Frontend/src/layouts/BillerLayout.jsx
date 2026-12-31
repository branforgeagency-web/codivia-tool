/* CODIVIA platform — medical biller layout: header + billing menu + routed page */
import { CertificatePreviewButton } from '../components/certificate/CertificatePreviewButton.jsx';
import { DashboardLayout } from '../components/layout/DashboardLayout.jsx';
import { BILLER_NAV } from '../config/navigation.js';
import { useSession } from '../context/SessionContext.jsx';
import { PATHS } from '../routes/paths.js';

export function BillerLayout() {
  const { session, logout } = useSession();
  return (
    <DashboardLayout
      session={session}
      onLogout={logout}
      navItems={BILLER_NAV}
      profilePath={PATHS.profile}
      sidebarFooter={
        <div className="side-foot">
          {session.user.id}
          <CertificatePreviewButton />
        </div>
      }
    />
  );
}
