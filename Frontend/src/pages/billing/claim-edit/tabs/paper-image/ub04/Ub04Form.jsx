import { Ub04Codes } from './Ub04Codes.jsx';
import { Ub04Insured } from './Ub04Insured.jsx';
import { Ub04Lines } from './Ub04Lines.jsx';
import { Ub04PayerBlock } from './Ub04PayerBlock.jsx';
import { Ub04Payers } from './Ub04Payers.jsx';
import { Ub04Top } from './Ub04Top.jsx';

// The UB-04 (CMS-1450) claim form, top to bottom; captions from meta.ub04.fl.
export function Ub04Form({ ub, page, meta, width }) {
  const fl = meta.ub04.fl;
  return (
    <div className="ub-form" style={{ width }}>
      <Ub04Top ub={ub} fl={fl} />
      <Ub04PayerBlock ub={ub} fl={fl} />
      <Ub04Lines ub={ub} page={page} perPage={meta.ub04.lines} fl={fl} />
      <Ub04Payers ub={ub} fl={fl} />
      <Ub04Insured ub={ub} fl={fl} />
      <Ub04Codes ub={ub} fl={fl} />
    </div>
  );
}
