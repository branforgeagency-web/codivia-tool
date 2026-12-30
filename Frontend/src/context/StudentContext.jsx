/* CODIVIA platform — student workspace state: results, saving, per-department stats, score.
   Shared by every student page through useStudent(). */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { CERT_THRESHOLD } from '../config/constants.js';
import { get, put } from '../services/apiHelper.js';
import { CERTIFICATES, CHART_RESULT } from '../services/endpoints.js';
import { useSession } from './SessionContext.jsx';

const StudentContext = createContext(null);

export function useStudent() {
  return useContext(StudentContext);
}

// Renders the child routes with the student state available.
export function StudentProvider() {
  const { session, codeDB, dbStatus } = useSession();
  const stu = session.user;
  const [results, setResults] = useState(stu.initialResults || {}); // chartId -> {accuracy, dept, ...}
  const [certificatePreview, setCertificatePreview] = useState(false);
  const [certificates, setCertificates] = useState([]);
  const [certificateLoading, setCertificateLoading] = useState(true);
  const [certificateError, setCertificateError] = useState('');
  const [certificateAttempt, setCertificateAttempt] = useState(0);
  const reloadCertificates = useCallback(() => setCertificateAttempt((attempt) => attempt + 1), []);

  useEffect(() => {
    let active = true;
    setCertificateLoading(true);
    setCertificateError('');
    get(CERTIFICATES, { params: { limit: 100, sortBy: 'issuedAt', order: 'desc' } })
      .then((response) => {
        if (!Array.isArray(response?.results)) throw new Error('The certificate response was invalid.');
        if (active) setCertificates(response.results);
      })
      .catch((error) => {
        if (active) setCertificateError(error.message || 'Could not load your certificates.');
      })
      .finally(() => {
        if (active) setCertificateLoading(false);
      });
    return () => {
      active = false;
    };
  }, [stu.uid, certificateAttempt]);

  // Submitting is idempotent: re-submitting the same chart overwrites its entry.
  const [saveState, setSaveState] = useState(''); // '' | 'saving' | 'saved' | 'error'

  // The server scores the work against the chart's answer key and saves the result:
  // PUT /chart-results/:chartId { dx, lines, pcs, drg, disp, decision, comment, notified, draft, timeSpent }
  //   -> { result: { accuracy, total, correct, checks: [{ ok, title, why }] ... }, saved, certificate }.
  // Returns { result, certificate } for the result screen.
  const submitChart = async (chartId, submission) => {
    setSaveState('saving');
    try {
      const { result, saved, certificate } = await put(CHART_RESULT(chartId), submission);
      setResults((cur) => ({ ...cur, [chartId]: saved }));
      if (certificate) {
        setCertificates((current) => [certificate, ...current.filter((item) => item.id !== certificate.id)]);
        setCertificateError('');
        setCertificateLoading(false);
      }
      setSaveState('saved');
      return { result, certificate };
    } catch (e) {
      console.error('submit chart', e);
      setSaveState('error');
      throw e;
    }
  };

  // The AI analysis scored a submission that had no score yet (chart without an answer key).
  const applyScore = useCallback((chartId, score) => {
    setResults((cur) => (cur[chartId] ? { ...cur, [chartId]: { ...cur[chartId], ...score } } : cur));
    reloadCertificates(); // it may have earned the certificate
  }, [reloadCertificates]);

  // Redo: the chart's score is gone on the server until the student submits again.
  const forgetResult = useCallback((chartId) => {
    setResults((cur) => {
      const { [chartId]: gone, ...rest } = cur;
      return rest;
    });
  }, []);

  // aggregate stats per department
  const stats = useMemo(() => {
    const perDept = {};
    const allocEntries = Object.entries(stu.depts); // only departments with charts (GET /my-charts)
    allocEntries.forEach(([dk, alloc]) => {
      const worked = Object.entries(results).filter(([id, r]) => r.dept === dk);
      const accs = worked.map(([, r]) => r.accuracy).filter((n) => n != null); // null = not scored yet
      const workedCount = worked.length;
      const avg = accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) : 0;
      perDept[dk] = {
        alloc,
        worked: workedCount,
        avg,
        certified: accs.length >= CERT_THRESHOLD, // only scored charts count, as on the server
      };
    });
    const totalWorked = Object.keys(results).length;
    const allAccs = Object.values(results).map((r) => r.accuracy).filter((n) => n != null);
    const overallAvg = allAccs.length
      ? Math.round(allAccs.reduce((a, b) => a + b, 0) / allAccs.length)
      : 0;
    const anyCertified = Object.values(perDept).some((d) => d.certified);
    return { perDept, totalWorked, scored: allAccs.length, overallAvg, anyCertified };
  }, [results, stu.depts]);

  // CODIVIA Score is earned, not granted. A student who has coded nothing has no
  // score yet — showing a floor of 550 made an untouched account look accomplished.
  const hasScore = stats.scored > 0;
  const codScore = hasScore
    ? Math.min(850, 300 + stats.scored * 2 + Math.round(stats.overallAvg * 2))
    : null;

  const value = {
    session,
    stu,
    codeDB,
    dbStatus,
    results,
    submitChart,
    applyScore,
    forgetResult,
    saveState,
    stats,
    certificates,
    certificateLoading,
    certificateError,
    reloadCertificates,
    certificatePreview,
    setCertificatePreview,
    hasScore,
    codScore,
  };
  return (
    <StudentContext.Provider value={value}>
      <Outlet />
    </StudentContext.Provider>
  );
}
