import { DataTable } from '../../../../components/index.js';
import { ServiceLineCell } from './ServiceLineCell.jsx';

// Claim service lines with their expected reimbursement (header groups from meta.serviceLineGroups).
export function ServiceLineTable({ lines, meta }) {
  return (
    <div className="bl-sl-wrap">
      <DataTable
        className="bl-sl"
        groups={meta.serviceLineGroups}
        rows={lines}
        rowKey={(l) => l._id || l.line}
        renderCell={(c, l) => <ServiceLineCell col={c} line={l} meta={meta} />}
        empty={meta.text.noServiceLines}
      />
    </div>
  );
}
