// One UB-04 form box: the printed caption (form ink) over the typed data (monospace).
// lines = several typed lines; area = CSS grid area name.
export function Box({ caption, children, lines, area, className = '', dataKey }) {
  return (
    <div className={`ub-box ${className}`} style={area ? { gridArea: area } : undefined} data-ce-key={dataKey}>
      {caption && <span className="ub-cap">{caption}</span>}
      {lines ? lines.map((l, i) => <div key={i} className="ub-val">{l || ' '}</div>) : <div className="ub-val">{children ?? ' '}</div>}
    </div>
  );
}
