import { fill } from '../../../components/index.js';

// Paper image bar: page x of n, the submission note, zoom out / value / in, fit to width.
export function PaperToolbar({ page, pages, onPage, zoom, onZoom, step, onFit, note, text }) {
  return (
    <div className="bl-ce-paperbar">
      <span className="bl-ce-pager">
        <button type="button" className="bl-icon-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label={text.prevPage}>
          <i className="bi bi-arrow-left" aria-hidden />
        </button>
        {text.page}
        <input className="bl-input bl-ce-num" type="number" min={1} max={pages} value={page} onChange={(e) => onPage(Math.min(pages, Math.max(1, Number(e.target.value) || 1)))} aria-label={text.page} />
        {fill(text.of, { n: pages })}
        <button type="button" className="bl-icon-btn" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label={text.nextPage}>
          <i className="bi bi-arrow-right" aria-hidden />
        </button>
      </span>
      <em className="bl-ce-paper-note">{note}</em>
      <span className="bl-ce-zoom">
        {text.zoom}
        <button type="button" className="bl-icon-btn" onClick={() => onZoom(zoom - step)} aria-label={text.zoomOut} title={text.zoomOut}>
          <i className="bi bi-zoom-out" aria-hidden />
        </button>
        <input className="bl-input bl-ce-num" type="number" value={zoom} onChange={(e) => onZoom(Number(e.target.value) || zoom)} aria-label={text.zoom} />
        <button type="button" className="bl-icon-btn" onClick={() => onZoom(zoom + step)} aria-label={text.zoomIn} title={text.zoomIn}>
          <i className="bi bi-zoom-in" aria-hidden />
        </button>
        <button type="button" className="bl-icon-btn" onClick={onFit} aria-label={text.fitWidth} title={text.fitWidth}>
          <i className="bi bi-arrows-expand-vertical" aria-hidden />
        </button>
      </span>
    </div>
  );
}
