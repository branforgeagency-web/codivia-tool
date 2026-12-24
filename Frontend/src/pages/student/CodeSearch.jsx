/* CODIVIA platform — CODIVIA Code Search page */
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { FindACode } from '../../components/code-search/FindACode.jsx';
import { useSession } from '../../context/SessionContext.jsx';
import { codeSearchPath } from '../../routes/paths.js';

// routes: /code-search (choose a code set) · /code-search/:set[/:tool] (that set only)
// When opened from a chart, location.state.returnTo holds that chart's path (kept on every move here).
export default function CodeSearchPage() {
  const { codeDB, dbStatus } = useSession(); // students and auditors
  const navigate = useNavigate();
  const location = useLocation();
  const { set = null, tool = null } = useParams();
  const returnTo = location.state?.returnTo;
  // a new code set is a new page (Back returns to the list); a tool change replaces the URL
  const onRoute = (nextSet, nextTool, replace = false) =>
    navigate(codeSearchPath(nextSet, nextTool), { replace, state: location.state });
  return (
    <>
      {returnTo && (
        <button className="backbtn" onClick={() => navigate(returnTo)}>
          ← Back to chart
        </button>
      )}
      <FindACode codeDB={codeDB} dbStatus={dbStatus} route={{ set, tool }} onRoute={onRoute} />
    </>
  );
}
