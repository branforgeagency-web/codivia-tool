/* CODIVIA platform — error guard for ONE part of a screen (a panel, a tab, a dialog).
 *
 * <SectionBoundary resetKey={activity} label="Chart Review">…</SectionBoundary>
 *
 * While nothing fails it renders its children only (no extra element, so the layout is unchanged).
 * If a child crashes while rendering, only this part shows a small inline message with "Try again";
 * the rest of the screen keeps working (in the workspace: autosave, coding, submit). A new resetKey
 * (e.g. another tab opened) clears the error. actions = extra buttons, e.g. Close for a dialog.
 * frame(node) = optional wrapper for the message (e.g. a modal overlay, so a failed dialog is seen).
 * The page-level ErrorBoundary still catches anything outside these sections.
 */
import { Component } from 'react';
import { ErrorState } from './ErrorState.jsx';

export class SectionBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(
      'UI error in ' + (this.props.label || 'a section'),
      error,
      info && info.componentStack,
    );
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const { label, message, actions = [], frame } = this.props;
    const note = (
      <ErrorState
        variant="inline"
        title={label ? label + ' couldn’t be shown' : 'This section couldn’t be shown'}
        message={
          message ||
          'The rest of the chart still works and your coding is saved automatically. Try again, or open another tab.'
        }
        onRetry={() => this.setState({ error: null })}
        actions={actions}
      />
    );
    return frame ? frame(note) : note;
  }
}
