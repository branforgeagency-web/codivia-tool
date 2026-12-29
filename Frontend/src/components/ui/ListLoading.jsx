import { ErrorState } from './ErrorState.jsx';

// ---- Loader for a filtered list: while a new filter, search or page is on its way, the old rows fade
// (and can't be clicked) under a "Loading…" label. The first load and quiet refreshes don't show it.
// If the new filter can't be loaded, the error and a retry replace the old rows.
// list = useApiList(…). Styles: .queue-results / .queue-loading in refinements.css ----
export function ListLoading({ list, label = 'Loading…', children }) {
  return (
    <div className="queue-results" aria-busy={list.switching}>
      {list.switching && (
        <div className="queue-loading" role="status">
          <span className="pager-spin" aria-hidden="true" />
          {label}
        </div>
      )}
      <div>{list.error && list.stale ? <ErrorState variant="inline" title="Couldn't load the list" message={list.error} onRetry={list.reload} /> : children}</div>
    </div>
  );
}
