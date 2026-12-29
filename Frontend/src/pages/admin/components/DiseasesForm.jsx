import { useState } from 'react';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { DeptIcon } from '../../../components/ui/DeptIcon.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { DiseaseNameBox, NewDisease } from '../../../components/diseases/NewDisease.jsx';
import { useDiseases } from '../../../hooks/useDiseases.js';
import { del, patch } from '../../../services/apiHelper.js';
import { ADMIN_DISEASE } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

// ---- Admin: the diseases of one department (Departments page and Browse Charts). Create, rename, and
// delete while it has no charts. onChanged: something was saved. ----

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

export function DiseasesForm({ dept, onClose, onChanged }) {
  const { data, error, reload } = useDiseases(dept.key);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const changed = () => {
    setEditing(null);
    reload();
    onChanged && onChanged();
  };

  if (toDelete)
    return (
      <ConfirmDialog
        title="Delete this disease?"
        subtitle={dept.name}
        warning={
          <>
            <b>{toDelete.name}</b> has no charts and will be deleted.
          </>
        }
        confirmLabel="Delete disease"
        busyLabel="Deleting…"
        onConfirm={() =>
          del(ADMIN_DISEASE(toDelete.id)).catch((e) => {
            throw new Error(errorText(e, 'Could not delete the disease. Please try again.'));
          })
        }
        onDone={changed}
        onClose={() => setToDelete(null)}
      />
    );

  return (
    <Modal
      title="Diseases"
      subtitle={dept.name}
      icon={
        <span className="md-avatar" aria-hidden="true">
          <DeptIcon dept={dept.key} icon={dept.icon} />
        </span>
      }
      onClose={onClose}
      footer={
        <button type="button" className="sc-ghost" onClick={onClose}>
          Close
        </button>
      }
    >
      {error ? (
        <div className="cvx-msg err" role="alert">
          {error}{' '}
          <button type="button" className="sc-ghost" onClick={reload}>
            Try again
          </button>
        </div>
      ) : !data ? (
        <PageLoader variant="inline" label="Loading diseases" />
      ) : (
        <>
          <NewDisease dept={dept.key} limits={data.limits} onCreated={changed} />
          {data.results.length > 0 && (
            <ul className="dz-list">
              {data.results.map((d) => {
                const used = d.pools.all + d.drafts;
                return (
                  <li key={d.id}>
                    {editing === d.id ? (
                      <DiseaseNameBox
                        initial={d.name}
                        label={'New name for ' + d.name}
                        saveLabel="Save"
                        busyLabel="Saving…"
                        maxLength={data.limits.name}
                        onCancel={() => setEditing(null)}
                        onSave={async (name) => {
                          await patch(ADMIN_DISEASE(d.id), { name });
                          changed();
                        }}
                      />
                    ) : (
                      <>
                        <div>
                          <b>{d.name}</b>
                          <span>{plural(d.pools.all, 'chart') + (d.drafts ? ' · ' + plural(d.drafts, 'draft') : '')}</span>
                        </div>
                        <div className="dz-acts">
                          <button type="button" className="sc-icon" title="Rename" aria-label={'Rename ' + d.name} onClick={() => setEditing(d.id)}>
                            <i className="bi bi-pencil" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="sc-icon danger"
                            disabled={used > 0}
                            title={used ? 'It has charts, so it cannot be deleted' : 'Delete'}
                            aria-label={'Delete ' + d.name}
                            onClick={() => setToDelete(d)}
                          >
                            <i className="bi bi-trash" aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="dz-note">
            {data.results.length ? '' : 'No diseases yet. Create the first one above. '}
            {data.general ? `${plural(data.general.pools.all, 'chart')} without a disease ${data.general.pools.all === 1 ? 'is' : 'are'} listed under ${data.general.name}. ` : ''}
            Students see these names when they choose charts.
          </p>
        </>
      )}
    </Modal>
  );
}
