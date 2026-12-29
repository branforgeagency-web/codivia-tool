import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { DeptIcon } from '../../../components/ui/DeptIcon.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { PageLoader } from '../../../components/ui/PageLoader.jsx';
import { DiseaseNameBox, NewDisease, NewSystem } from '../../../components/diseases/NewDisease.jsx';
import { useDiseases } from '../../../hooks/useDiseases.js';
import { useDragMove } from '../../../hooks/useDragMove.js';
import { useSingleFlight } from '../../../hooks/useSingleFlight.js';
import { del, patch } from '../../../services/apiHelper.js';
import { ADMIN_DISEASE, ADMIN_SYSTEM } from '../../../services/endpoints.js';
import { errorText } from '../../../utils/apiError.js';

// ---- Admin: the systems of one department with their diseases (Departments page and Browse Charts). Create,
// rename, move a disease to another system (drag its row, or the pencil), and delete what is empty. onChanged: something was saved.
// onView(key): the eye button, show the charts of that disease (its id) or system ('sys:<id>') in the page. ----

const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const usedBy = (d) => d.pools.all + d.drafts;

function ViewCharts({ name, charts, onClick }) {
  const text = charts ? 'View ' + plural(charts, 'chart') : 'No charts yet';
  return (
    <button type="button" className="sc-icon" disabled={!charts} title={text} aria-label={text + ': ' + name} onClick={onClick}>
      <i className="bi bi-eye" aria-hidden="true" />
    </button>
  );
}

function RowButtons({ name, used, usedText, onRename, onDelete, children }) {
  return (
    <div className="dz-acts">
      {children}
      <button type="button" className="sc-icon" title="Rename" aria-label={'Rename ' + name} onClick={onRename}>
        <i className="bi bi-pencil" aria-hidden="true" />
      </button>
      <button type="button" className="sc-icon danger" disabled={used} title={used ? usedText : 'Delete'} aria-label={'Delete ' + name} onClick={onDelete}>
        <i className="bi bi-trash" aria-hidden="true" />
      </button>
    </div>
  );
}

export function DiseasesForm({ dept, onClose, onChanged, onView }) {
  const { data, error, reload } = useDiseases(dept.key);
  const [open, setOpen] = useState(''); // the one name box that is open: 'edit:<id>' or 'add:<system id>'
  const [toDelete, setToDelete] = useState(null); // { word, name, url }
  const [moveError, setMoveError] = useState('');
  const [moved, setMoved] = useState(null); // the last drag: { disease, from, to }, for Undo
  const [editSystem, setEditSystem] = useState(''); // system picked in the open disease box
  const [run, moving] = useSingleFlight();
  const close = () => setOpen('');
  const changed = () => {
    close();
    setMoved(null);
    reload();
    onChanged && onChanged();
  };
  const move = (d, system, undo) =>
    d.system !== system &&
    run(async () => {
      setMoveError('');
      try {
        await patch(ADMIN_DISEASE(d.id), { system });
        changed();
        if (!undo) setMoved({ disease: { ...d, system }, from: d.system, to: system });
      } catch (e) {
        setMoveError(errorText(e, 'Could not move the disease. Please try again.'));
      }
    });
  const { drag, start } = useDragMove(move, '.md-body');
  const systemName = (id) => data?.systems.find((s) => s.id === id)?.name;

  // The delete question opens on top of the panel; Esc then closes only the question.
  const question = toDelete && (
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

  const renameBox = (item, limits, url, word, extra) => (
    <DiseaseNameBox
      initial={item.name}
      label={'New name for ' + item.name}
      word={word}
      saveLabel="Save"
      busyLabel="Saving…"
      maxLength={limits.name}
      onCancel={close}
      onSave={async (name) => {
        await patch(url, { name, ...(extra && editSystem !== item.system && { system: editSystem }) });
        changed();
      }}
    >
      {extra}
    </DiseaseNameBox>
  );

  const canDrag = (d) => data.systems.length > 1 && !moving && open !== 'edit:' + d.id;

  const panel = (
    <Modal
      side
      inPage
      size="lg"
      title="Systems & diseases"
      subtitle={dept.name}
      icon={
        <span className="md-avatar" aria-hidden="true">
          <DeptIcon dept={dept.key} icon={dept.icon} />
        </span>
      }
      onClose={toDelete ? undefined : onClose}
      footer={
        <>
          {moved && (
            <div className="dz-moved" role="status">
              <span>
                <b>{moved.disease.name}</b> moved to {systemName(moved.to)}
              </span>
              <button type="button" className="sc-ghost" disabled={moving} onClick={() => move(moved.disease, moved.from, true)}>
                Undo
              </button>
            </div>
          )}
          <button type="button" className="sc-ghost" onClick={onClose}>
            Close
          </button>
        </>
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
          {data.systems.length > 1 && data.results.length > 0 && <p className="dz-note">Drag a disease onto another system to move it.</p>}
          {data.systems.map((s) => {
            const diseases = data.results.filter((d) => d.system === s.id);
            return (
              <section key={s.id} data-drop={s.id} className={'dz-system' + (drag && drag.over === s.id && drag.item.system !== s.id ? ' drop' : '')} aria-label={s.name}>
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
                        <ViewCharts name={s.name} charts={s.pools.all} onClick={() => onView('sys:' + s.id)} />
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
                      <li key={d.id} className={canDrag(d) ? 'can-drag' + (drag && drag.item.id === d.id ? ' dragged' : '') : undefined} onPointerDown={canDrag(d) ? (e) => start(e, d) : undefined}>
                        {open === 'edit:' + d.id ? (
                          renameBox(
                            d,
                            data.limits,
                            ADMIN_DISEASE(d.id),
                            'disease',
                            <select className="ma-level ma-disease" aria-label={'System of ' + d.name} value={editSystem} onChange={(e) => setEditSystem(e.target.value)}>
                              {data.systems.map((x) => (
                                <option key={x.id} value={x.id}>
                                  {x.name}
                                </option>
                              ))}
                            </select>
                          )
                        ) : (
                          <>
                            {canDrag(d) && (
                              <span className="dz-grip" data-grip title="Drag to another system">
                                <i className="bi bi-grip-vertical" aria-hidden="true" />
                              </span>
                            )}
                            <div>
                              <b>{d.name}</b>
                              <span>{plural(d.pools.all, 'chart') + (d.drafts ? ' · ' + plural(d.drafts, 'draft') : '')}</span>
                            </div>
                            <RowButtons
                              name={d.name}
                              used={usedBy(d) > 0}
                              usedText="It has charts, so it cannot be deleted"
                              onRename={() => {
                                setEditSystem(d.system);
                                setOpen('edit:' + d.id);
                              }}
                              onDelete={() => setToDelete({ word: 'disease', name: d.name, url: ADMIN_DISEASE(d.id) })}
                            >
                              <ViewCharts name={d.name} charts={d.pools.all} onClick={() => onView(d.id)} />
                            </RowButtons>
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
  return (
    <>
      {panel}
      {question}
      {drag &&
        createPortal(
          <div className="dz-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
            {drag.item.name}
          </div>,
          document.body
        )}
    </>
  );
}
