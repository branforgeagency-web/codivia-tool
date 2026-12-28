import { useNavigate } from 'react-router-dom';
import { Tabs, useTabPanel } from './Tabs.jsx';
import './page-tabs.css';

// ---- Tabs of one page where each tab has its own address, so links and Back work.
// tabs: [{ value, label, path }] · value: the open tab · children: its content ----
export function PageTabs({ tabs, value, label, children }) {
  const navigate = useNavigate();
  const { id, panelProps } = useTabPanel();
  return (
    <>
      <Tabs id={id} label={label} className="pt-tabs" items={tabs} value={value} onChange={(v) => navigate(tabs.find((t) => t.value === v).path)} />
      {/* The content starts with its own buttons and fields, so the panel is not a focus stop (no focus box around it). */}
      <div {...panelProps} tabIndex={undefined}>
        {children}
      </div>
    </>
  );
}
