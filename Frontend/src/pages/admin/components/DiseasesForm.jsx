import { useState } from 'react';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { DeptIcon } from '../../../components/ui/DeptIcon.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { DiseaseNameBox, NewDisease, NewSystem } from '../../../components/diseases/NewDisease.jsx';
import { useDiseases } from '../../../hooks/useDiseases.js';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { del, patch } from '../../../services/apiHelper.js';
import { ADMIN_DISEASE, ADMIN_SYSTEM } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

// ---- Admin: the systems of one department with their diseases (Departments page and Browse Charts). Create,
// rename, move a disease to another system, and delete what is empty. onChanged: something was saved. ----

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const usedBy = (d) => d.pools.all + d.drafts;

function RowButtons({ name, used, usedText, onRename, onDelete }) {
  return (
    <div className="dz-acts">
      <button type="button" className="sc-icon" title="Rename" aria-label={'Rename ' + name} onClick={onRename}>
        <i className="bi bi-pencil" aria-hidden="true" />
      </button>
      <button type="button" className="sc-icon danger" disabled={used} title={used ? usedText : 'Delete'} aria-label={'Delete ' + name} onClick={onDelete}>
        <i className="bi bi-trash" aria-hidden="true" />
      </button>
    </div>
  );
}

export function DiseasesForm({ dept, onClose, onChanged }) {
  const { data, error, reload } = useDiseases(dept.key);
  const [open, setOpen] = useState(''); // the one name box that is open: 'edit:<id>' or 'add:<system id>'
  const [toDelete, setToDelete] = useState(null); // { word, name, url }
  const [moveError, setMoveError] = useState('');
  const [run, moving] = useSingleFlight();
  const close = () => setOpen('');
  const changed = () => {
    close();
    reload();
    onChanged && onChanged();
  };
  const move = (d, system) =>
    run(async () => {
      setMoveError('');
      try {
        await patch(ADMIN_DISEASE(d.id), { system });
        changed();
      } catch (e) {
        setMoveError(errorText(e, 'Could not move the disease. Please try again.'));
      }
    });

  if (toDelete)
    return (
      <ConfirmDialog
        title={`Delete this ${toDelete.word}?`}
        subtitle={dept.name}
        warning={
          <>
            <b>{toDelete.name}</b> is empty and will be deleted.
          </>
        }
        confirmLabel={'Delete ' + toDelete.word}
        busyLabel="Deleting…"
        onConfirm={() =>
          del(toDelete.url).catch((e) => {
            throw new Error(errorText(e, `Could not delete the ${toDelete.word}. Please try again.`));
          })
        }
        onDone={changed}
        onClose={() => setToDelete(null)}
      />
    );

  const renameBox = (item, limits, url, word) => (
    <DiseaseNameBox
      initial={item.name}
      label={'New name for ' + item.name}
      word={word}
      saveLabel="Save"
      busyLabel="Saving…"
      maxLength={limits.name}
      onCancel={close}
      onSave={async (name) => {
        await patch(url, { name });
        changed();
      }}
    />
  );

  return (
    <Modal
      title="Systems & diseases"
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
        <PageLoader variant="inline" label="Loading systems and diseases" />
      ) : (
        <>
          <NewSystem dept={dept.key} limits={data.systemLimits} onCreated={changed} />
          {moveError && (
            <div className="cvx-msg err" role="alert">
              {moveError}
            </div>
          )}
          {data.systems.map((s) => {
            const diseases = data.results.filter((d) => d.system === s.id);
            return (
              <section key={s.id} className="dz-system" aria-label={s.name}>
                <header>
                  {open === 'edit:' + s.id ? (
                    renameBox(s, data.systemLimits, ADMIN_SYSTEM(s.id), 'system')
                  ) : (
                    <>
                      <div>
                        <b>{s.name}</b>
                        <span>{plural(diseases.length, 'disease') + ' · ' + plural(s.pools.all, 'chart')}</span>
                      </div>
                      <div className="dz-acts">
                        <button type="button" className="sc-ghost" aria-label={'Add a disease to ' + s.name} onClick={() => setOpen('add:' + s.id)}>
                          + Disease
                        </button>
                        {!s.isGeneral && (
                          <RowButtons
                            name={s.name}
                            used={diseases.length > 0}
                            usedText="It has diseases, so it cannot be deleted"
                            onRename={() => setOpen('edit:' + s.id)}
                            onDelete={() => setToDelete({ word: 'system', name: s.name, url: ADMIN_SYSTEM(s.id) })}
                          />
                        )}
                      </div>
                    </>
                  )}
                </header>
                {open === 'add:' + s.id && <NewDisease dept={dept.key} system={s.id} limits={data.limits} onCancel={close} onCreated={changed} />}
                {diseases.length > 0 && (
                  <ul className="dz-list">
                    {diseases.map((d) => (
                      <li key={d.id}>
                        {open === 'edit:' + d.id ? (
                          renameBox(d, data.limits, ADMIN_DISEASE(d.id), 'disease')
                        ) : (
                          <>
                            <div>
                              <b>{d.name}</b>
                              <span>{plural(d.pools.all, 'chart') + (d.drafts ? ' · ' + plural(d.drafts, 'draft') : '')}</span>
                            </div>
                            {data.systems.length > 1 && (
                              <select className="ma-level ma-disease" aria-label={'System of ' + d.name} title="Move to another system" value={d.system} disabled={moving} onChange={(e) => move(d, e.target.value)}>
                                {data.systems.map((x) => (
                                  <option key={x.id} value={x.id}>
                                    {x.name}
                                  </option>
                                ))}
                              </select>
                            )}
                            <RowButtons
                              name={d.name}
                              used={usedBy(d) > 0}
                              usedText="It has charts, so it cannot be deleted"
                              onRename={() => setOpen('edit:' + d.id)}
                              onDelete={() => setToDelete({ word: 'disease', name: d.name, url: ADMIN_DISEASE(d.id) })}
                            />
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
          <p className="dz-note">
            {data.general ? `${plural(data.general.pools.all, 'chart')} without a disease ${data.general.pools.all === 1 ? 'is' : 'are'} listed under ${data.general.name}. ` : ''}
            Students see these names when they choose charts.
          </p>
        </>
      )}
    </Modal>
  );
}
