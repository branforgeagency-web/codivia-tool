import { useEffect, useRef, useState } from 'react';

// ---- Drag a row onto a target, with a mouse (anywhere on the row) or a finger (its [data-grip] handle, so the
// list still scrolls). Targets carry data-drop="<id>"; `scroller` is the selector of the box that scrolls near
// its edges. Esc cancels. drag = { item, x, y, over } while dragging, else null. ----

const START = 5; // px before a press becomes a drag
const EDGE = 70; // px from the edge where the list starts to scroll
const STEP = 12; // px per frame

export function useDragMove(onDrop, scroller) {
  const [drag, setDrag] = useState(null);
  const end = useRef(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  useEffect(() => () => end.current && end.current(), []);

  const start = (ev, item) => {
    if (ev.button !== 0 || end.current || ev.target.closest('button, input, select')) return;
    if (ev.pointerType !== 'mouse' && !ev.target.closest('[data-grip]')) return;
    const box = ev.currentTarget.closest(scroller);
    const from = { x: ev.clientX, y: ev.clientY };
    const id = ev.pointerId;
    let at = from;
    let active = false;
    let frame = 0;
    const show = () => {
      const target = document.elementFromPoint(at.x, at.y)?.closest('[data-drop]');
      const over = target ? target.dataset.drop : null;
      setDrag({ item, ...at, over });
      return over;
    };
    const scroll = () => {
      const r = box && box.getBoundingClientRect();
      const by = !r ? 0 : at.y < r.top + EDGE ? -STEP : at.y > r.bottom - EDGE ? STEP : 0;
      if (by) {
        box.scrollTop += by;
        show();
      }
      frame = requestAnimationFrame(scroll);
    };
    const move = (e) => {
      if (e.pointerId !== id) return;
      at = { x: e.clientX, y: e.clientY };
      if (!active) {
        if (Math.hypot(at.x - from.x, at.y - from.y) < START) return;
        active = true;
        document.body.classList.add('is-dragging');
        frame = requestAnimationFrame(scroll);
      }
      show();
    };
    const up = (e) => {
      if (e.pointerId !== id) return;
      const over = active ? show() : null;
      end.current();
      if (over != null) drop.current(item, over);
    };
    const cancel = (e) => e.pointerId === id && end.current();
    // Capture on window: runs before the panel's own Esc, which would close it.
    const key = (e) => {
      if (e.key !== 'Escape' || !active) return;
      e.stopImmediatePropagation();
      end.current();
    };
    end.current = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key, true);
      document.body.classList.remove('is-dragging');
      end.current = null;
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key, true);
  };

  return { drag, start };
}
