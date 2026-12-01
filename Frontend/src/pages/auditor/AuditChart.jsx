/* CODIVIA platform — auditor: the student's chart, read-only, in the same EHR screens the student
   coded from (Chart Review, Episode, Notes, Treatments, PatientIQ, Patient Message, Demographics,
   Flowsheets, Synopsis, and Denial Work on denial charts). Wrap-Up is left out: the student's coding
   is on the audit worksheet beside it. Actions that change a chart (route, use codes, new query)
   are not passed, so those buttons are hidden. */
import { useMemo, useState } from 'react';
import { useReference } from '../../hooks/useReference.js';
import {
  activityTabs,
  ActivityTabs,
  ChartReview,
  chartReviewRows,
  Demographics,
  Episode,
  Flowsheets,
  NotesActivity,
  PatientIQ,
  PatientMessage,
  Synopsis,
  Treatments,
  visitModel,
} from '../student/workspace/ehr/index.js';
import { documentsOf, settingOf } from '../student/workspace/model.js';
import { DenialLeft } from '../student/workspace/Denial.jsx';
import { SectionBoundary } from '../../components/ui/SectionBoundary.jsx';
import '../student/workspace/workspace.css';

const HIDDEN = ['wrap']; // the student's coding is on the worksheet

export function AuditChart({ chart, work, sheet, workLabel }) {
  const { ref: lists } = useReference();
  const queries = (work && work.queries) || [];
  const docs = useMemo(() => documentsOf(chart, queries), [chart, queries]);
  const rows = useMemo(() => chartReviewRows(chart, docs), [chart, docs]);
  const set = useMemo(() => settingOf(chart), [chart]);
  // visitModel shows this visit's coding from the student's sheet.
  const coded = useMemo(() => ({ dx: (sheet && sheet.dx) || [], lines: (sheet && sheet.lines) || [] }), [sheet]);
  const tabs = activityTabs(chart).filter((t) => !HIDDEN.includes(t.key));
  const [activity, setActivity] = useState(tabs[0].key);
  const [docKey, setDocKey] = useState(docs[0] && docs[0].key);
  const [find, setFind] = useState('');
  const [history, setHistory] = useState({ back: [], fwd: [] });

  const go = (key) => {
    if (key === activity) return;
    setHistory((h) => ({ back: [...h.back, activity].slice(-20), fwd: [] }));
    setActivity(key);
  };
  const step = (dir) =>
    setHistory((h) => {
      const from = dir < 0 ? h.back : h.fwd;
      if (!from.length) return h;
      const to = from[from.length - 1];
      setActivity(to);
      return dir < 0 ? { back: h.back.slice(0, -1), fwd: [...h.fwd, activity] } : { back: [...h.back, activity], fwd: h.fwd.slice(0, -1) };
    });
  const openNotes = (key) => {
    if (key) setDocKey(key);
    go('notes');
  };

  const views = {
    review: () => <ChartReview rows={rows} find={find} onOpenNotes={openNotes} visitOf={(row) => visitModel({ chart, docs, draft: coded, row: row.prev ? row : null })} />,
    episode: () => <Episode chart={chart} rows={rows} onOpenNotes={openNotes} />,
    notes: () => <NotesActivity rows={rows} find={find} setFind={setFind} docKey={docKey} onSelectDoc={setDocKey} handwritten={chart.handwritten} />,
    treat: () => <Treatments chart={chart} docs={docs} find={find} />,
    coding: () => (
      <div className="ehr-denialleft">
        <DenialLeft chart={{ ...chart, work }} docs={docs} lists={lists} />
      </div>
    ),
    iq: () => <PatientIQ chart={chart} docs={docs} find={find} />,
    msg: () => <PatientMessage clinical={chart.clinical} queries={queries} />,
    demo: () => <Demographics chart={chart} />,
    flow: () => <Flowsheets chart={chart} docs={docs} />,
    synopsis: () => <Synopsis chart={chart} set={set} docs={docs} workLabel={workLabel} onOpenNotes={openNotes} />,
  };
  const view = views[activity] || views[tabs[0].key];

  return (
    <section className="card au-ehr wsx ehr" aria-label="Student’s chart (read-only)">
      <ActivityTabs
        tabs={tabs}
        active={activity}
        onTab={go}
        onBack={() => step(-1)}
        onForward={() => step(1)}
        canBack={history.back.length > 0}
        canForward={history.fwd.length > 0}
      />
      <div className="au-ehr-stage">
        <SectionBoundary resetKey={activity} label={(tabs.find((t) => t.key === activity) || {}).label}>{view()}</SectionBoundary>
      </div>
    </section>
  );
}
