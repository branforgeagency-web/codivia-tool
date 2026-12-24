import { useRef, useState } from 'react';
import { useFocusMark } from '../../useFocusMark.js';
import { PaperToolbar } from './PaperToolbar.jsx';
import { Ub04Form } from './ub04/Ub04Form.jsx';

const FORM_WIDTH = 820; // px of the drawn form at 100 %

// Paper Image tab: the UB-04 the claim prints as, page by page, with zoom. An electronic claim's
// image says it is not for submission.
export function PaperImageTab({ claim, meta, focus }) {
  const z = meta.claimEdit.zoom;
  const [zoom, setZoom] = useState(z.start);
  const [page, setPage] = useState(1);
  const scroller = useRef(null);
  const box = useFocusMark(focus);
  const clamp = (v) => Math.min(z.max, Math.max(z.min, Math.round(v)));
  const fit = () => scroller.current && setZoom(clamp(((scroller.current.clientWidth - 40) / FORM_WIDTH) * 100));
  const t = meta.claimEdit.text;
  return (
    <div className="bl-ce-paper">
      <PaperToolbar
        page={page}
        pages={claim.ub.pages}
        onPage={setPage}
        zoom={zoom}
        onZoom={(v) => setZoom(clamp(v))}
        step={z.step}
        onFit={fit}
        note={claim.paper ? t.paperNote : t.notForSubmission}
        text={t}
      />
      <div className="bl-ce-paper-scroll" ref={scroller}>
        <h3 className="bl-ce-paper-title">{t.imageTitle}</h3>
        <div ref={box} style={{ zoom: zoom / 100 }}>
          <Ub04Form ub={claim.ub} page={page} meta={meta} width={FORM_WIDTH} />
        </div>
      </div>
    </div>
  );
}
