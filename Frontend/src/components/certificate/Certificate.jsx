import { useRef } from 'react';
import { brand } from '../../config/brand.js';
import { ELEMENT_LABELS } from '../../config/constants.js';
import { CertificateSheet } from './CertificateSheet.jsx';
import { printCertificates } from './printCertificates.js';

const CODE_SETS = { ...ELEMENT_LABELS, EM: 'E/M' };

// An issued certificate with its Download button.
export function Certificate({ certificate }) {
  const ref = useRef(null);
  const download = () =>
    printCertificates([ref.current.querySelector('.cvcert-wrap')], 'Codivia certificate ' + certificate.certificateNo);
  return (
    <div ref={ref} style={{ marginBottom: 40 }}>
      <CertificateSheet
        certificate={certificate}
        codeSets={(certificate.elements || []).map((element) => CODE_SETS[element] || element)}
        logo={brand.logo}
        note="Anyone can check this certificate on the Codivia website with its certificate number."
      />
      <button type="button" className="btn btn-teal" onClick={download} style={{ marginTop: 18 }}>
        <i className="bi bi-download" aria-hidden="true" /> Download PDF
      </button>
    </div>
  );
}
