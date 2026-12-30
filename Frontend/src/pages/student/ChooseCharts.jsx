import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChartBrowser } from '../../components/charts/ChartBrowser.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { PageTabs } from '../../components/ui/PageTabs.jsx';
import { PageLoader } from '../../components/ui/PageLoader.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { useSession } from '../../context/SessionContext.jsx';
import { PATHS } from '../../routes/paths.js';
import { del, get, post } from '../../services/apiHelper.js';
import { MY_PICK, MY_PICK_CHARTS, MY_PICK_NEXT, MY_PICKS } from '../../services/endpoints.js';
import { errorText } from '../../utils/apiError.js';
import { BuyCharts } from './store/BuyCharts.jsx';
import './choose-charts.css';

// ---- Student: Choose Charts, two tabs: /choose-charts and /buy-charts (store/BuyCharts.jsx). Spends the free + bought balance on any department,
// system, disease and difficulty. Wording, states, levels and limits come from GET /my-picks. ----

const plural = (n) => `${n} chart${n === 1 ? '' : 's'}`;

const TABS = [
  { value: 'choose', label: 'Choose charts', path: PATHS.chooseCharts },
  { value: 'buy', label: 'Buy charts', path: PATHS.buyCharts },
];

export default function ChooseChartsPage({ tab = 'choose' }) {
  const [chosen, setChosen] = useState(() => new Set()); // kept while moving between pages, departments and tabs
  return (
    <div className="my-charts">
      <div className="page-head">
        <h1>Choose Charts</h1>
        <p>Use your chart balance on any department, system, disease and difficulty, or buy more charts.</p>
      </div>
      <PageTabs tabs={TABS} value={tab} label="Choose or buy charts">
        {tab === 'buy' ? <BuyCharts /> : <ChooseTab chosen={chosen} setChosen={setChosen} />}
      </PageTabs>
    </div>
  );
}

function ChooseTab({ chosen, setChosen }) {
  const { refreshAllocations } = useSession();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [count, setCount] = useState('10');
  const [notice, setNotice] = useState(null); // { tone, text }
  const [version, setVersion] = useState(0);
  const [ask, setAsk] = useState(null); // what the student is asked to confirm: { title, confirmLabel, busyLabel, body, warning, send }

  const load = useCallback(async () => {
    setError('');
    try {
      setInfo(await get(MY_PICKS));
    } catch (e) {
      setError(errorText(e, 'Could not load your chart balance.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error && !info) return <ErrorState variant="inline" title="Couldn't load your charts" message={error} onRetry={load} />;
  if (!info) return <PageLoader variant="inline" label="Loading your chart balance" />;

  const { balance, text, limits } = info;
  const most = Math.min(balance.left, limits.perRequest);
  const over = chosen.size > most;

  const toggle = (ids, on) =>
    setChosen((cur) => {
      const next = new Set(cur);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const refresh = () => {
    setVersion((v) => v + 1);
    return Promise.allSettled([load(), refreshAllocations()]);
  };

  // Runs in the confirm dialog, which blocks a second click and shows the error. The page then shows the
  // server's balance and list again, also after a refusal.
  const save = async () => {
    setNotice(null);
    try {
      const r = await ask.send();
      setNotice({ tone: 'ok', text: r.message });
      setChosen(new Set());
    } catch (e) {
      refresh();
      throw new Error(errorText(e, 'Could not save your charts. Please try again.'));
    }
    await refresh();
  };

  // `left` lets the server refuse if the balance is no longer the one shown here.
  const { left } = balance;
  const askAdd = (n, body, send) =>
    setAsk({ title: `Add ${plural(n)}?`, confirmLabel: `Yes, add ${plural(n)}`, busyLabel: 'Adding…', warning: text.confirmNote, body, send });
  const addChosen = () => {
    const charts = [...chosen];
    askAdd(
      charts.length,
      <>
        <p className="cc-ask">
          You will have <b>{left - charts.length}</b> left to choose.
        </p>
        <ul className="cc-ask-ids" aria-label="Charts to add">
          {charts.map((id) => (
            <li key={id}>{id}</li>
          ))}
        </ul>
      </>,
      () => post(MY_PICKS, { charts, left }),
    );
  };
  const addNext = ({ dept, disease, level }, n) => {
    const department = info.departments.find((d) => d.key === dept);
    const group = department?.diseases?.find((d) => d.key === disease);
    askAdd(
      n,
      <p className="cc-ask">
        The next available charts of <b>{department?.name}</b>{group && <>, {group.isSystem ? 'system' : 'disease'}: <b>{group.name}</b></>}, difficulty: <b>{info.levels.find((l) => l.key === level)?.label}</b>. You will have{' '}
        <b>{left - n}</b> left to choose.
      </p>,
      () => post(MY_PICK_NEXT, { dept, disease, level, count: n, left }),
    );
  };
  const askRemove = (id) => setAsk({ title: `Remove ${id}?`, confirmLabel: 'Remove', busyLabel: 'Removing…', send: () => del(MY_PICK(id)) });

  const nextCount = (available = most) => Math.min(Number(count) || 0, most, available);

  return (
    <>
      <div className="stat-row">
        <StatCard k="Left to choose" v={balance.left} s="charts in your balance" teal />
        <StatCard k="Chosen" v={balance.picked} s="from your balance" />
        <StatCard k="Total" v={balance.total} s={`${balance.free} free · ${balance.total - balance.free} bought`} />
      </div>
      {balance.total > 0 && <p className="cc-note">{text.lockNote}{balance.total > balance.free && ` ${text.endsNote}`}</p>}

      {notice && (
        <div className={'cvx-msg ' + notice.tone} role={notice.tone === 'err' ? 'alert' : 'status'}>
          {notice.text}
        </div>
      )}

      <ChartBrowser
        endpoint={MY_PICK_CHARTS}
        info={info}
        version={version}
        expiredNote={text.expiredNote}
        rowOn={(c) => chosen.has(c.id)}
        tools={(where) =>
          balance.left > 0 && (
            <div className="cc-next">
              <label className="cc-field">
                How many
                <input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, '').slice(0, 3))} />
              </label>
              <button type="button" className="btn btn-ghost" disabled={!nextCount(where.available)} onClick={() => addNext(where, nextCount(where.available))}>
                {nextCount(where.available) ? `Add next ${nextCount(where.available)}` : 'Add next'}
              </button>
            </div>
          )
        }
        header={(rows) => {
          const ids = rows.filter((c) => c.state !== 'mine').map((c) => c.id);
          if (!balance.left || !ids.length) return null;
          return (
            <li className="cc-row cc-all">
              <label>
                <input type="checkbox" checked={ids.every((id) => chosen.has(id))} onChange={(e) => toggle(ids, e.target.checked)} />
                Select this page
              </label>
            </li>
          );
        }}
        check={(c) => {
          const mine = c.state === 'mine';
          return <input type="checkbox" checked={mine || chosen.has(c.id)} disabled={mine || !balance.left} onChange={(e) => toggle([c.id], e.target.checked)} />;
        }}
        action={(c) =>
          c.canRemove && (
            <button type="button" className="btn btn-ghost" aria-label={`Remove ${c.id}`} onClick={() => askRemove(c.id)}>
              Remove
            </button>
          )
        }
      />

      {chosen.size > 0 && (
        <div className="cc-bar" role="region" aria-label="Chosen charts">
          <span className={over ? 'cc-over' : ''}>
            {over ? `${plural(chosen.size)} selected, but you can add ${most} now.` : `${plural(chosen.size)} selected · ${balance.left - chosen.size} left after adding`}
          </span>
          <button type="button" className="btn btn-ghost" onClick={() => setChosen(new Set())}>
            Clear
          </button>
          <button type="button" className="btn btn-teal" disabled={over} onClick={addChosen}>
            Add to My Charts
          </button>
        </div>
      )}

      {!balance.left && !ask && (
        <Modal
          inPage
          title={balance.total ? text.usedTitle : text.noneTitle}
          footer={
            <>
              <button type="button" className="sc-ghost" onClick={() => navigate(PATHS.charts)}>
                Go to My Charts
              </button>
              <button type="button" className="dc-action" autoFocus onClick={() => navigate(PATHS.buyCharts)}>
                Buy charts
              </button>
            </>
          }
        >
          {notice && notice.tone === 'ok' && <div className="cvx-msg ok">{notice.text}</div>}
          <p className="cc-ask">{balance.total ? text.used : text.none}</p>
        </Modal>
      )}

      {ask && (
        <ConfirmDialog title={ask.title} tone="warn" warning={ask.warning} confirmLabel={ask.confirmLabel} busyLabel={ask.busyLabel} onConfirm={save} onClose={() => setAsk(null)}>
          {ask.body}
        </ConfirmDialog>
      )}
    </>
  );
}
