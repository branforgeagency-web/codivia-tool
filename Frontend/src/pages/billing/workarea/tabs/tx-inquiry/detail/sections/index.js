// Transaction Detail section key (meta.txDetailSections) → section. One file per section.
import { ContractualCalcSection } from './ContractualCalcSection.jsx';
import { FinClassSection } from './FinClassSection.jsx';
import { PaymentActionsSection } from './PaymentActionsSection.jsx';
import { PaymentAmountsSection } from './PaymentAmountsSection.jsx';
import { RemitCodesSection } from './RemitCodesSection.jsx';
import { ServiceLinesSection } from './ServiceLinesSection.jsx';
import { SummarySection } from './SummarySection.jsx';

export const DETAIL_SECTIONS = {
  summary: SummarySection,
  paymentAmounts: PaymentAmountsSection,
  remitCodes: RemitCodesSection,
  paymentActions: PaymentActionsSection,
  serviceLines: ServiceLinesSection,
  contractualCalc: ContractualCalcSection,
  finClass: FinClassSection,
};
