import { useNavigate } from 'react-router-dom';
import { useStudent } from '../../context/StudentContext.jsx';
import { PATHS } from '../../routes/paths.js';

// Sidebar button for coders and billers, development only: shows a sample on the Certificate page.
export function CertificatePreviewButton() {
  const { certificatePreview, setCertificatePreview } = useStudent();
  const navigate = useNavigate();
  if (!import.meta.env.DEV) return null;
  return (
    <button
      type="button"
      onClick={() => {
        setCertificatePreview((value) => !value);
        navigate(PATHS.certificate);
      }}
      style={{
        marginTop: 10,
        width: '100%',
        fontSize: 11,
        fontWeight: 700,
        padding: '7px 8px',
        borderRadius: 6,
        cursor: 'pointer',
        border: '1px solid ' + (certificatePreview ? 'var(--color-brand)' : 'var(--tone-e3bd5c)'),
        background: certificatePreview ? 'var(--color-brandLight)' : 'var(--tone-fff2cf)',
        color: certificatePreview ? 'var(--color-brandDark)' : 'var(--tone-9a6b12)',
      }}
    >
      {certificatePreview ? '✓ Test preview on' : 'Preview test certificate'}
    </button>
  );
}
