import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useStuck } from './useStuck.js';

function Bar() {
  const mark = React.useRef(null);
  const stuck = useStuck(mark);
  return (
    <div style={{ overflowY: 'auto' }}>
      <div ref={mark} />
      <div data-testid="bar" className={stuck ? 'stuck' : ''} />
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useStuck', () => {
  it('is stuck only while the marker has scrolled above the top', () => {
    let fire;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      vi.fn(function (cb) {
        fire = cb;
        this.observe = vi.fn();
        this.disconnect = disconnect;
      }),
    );
    const { getByTestId, unmount } = render(<Bar />);
    const at = (isIntersecting, top) =>
      act(() => fire([{ isIntersecting, boundingClientRect: { top }, rootBounds: { top: 33 } }]));
    at(false, 10); // scrolled past the top → stuck
    expect(getByTestId('bar').className).toBe('stuck');
    at(true, 60); // back in view
    expect(getByTestId('bar').className).toBe('');
    at(false, 900); // below the screen is not "stuck"
    expect(getByTestId('bar').className).toBe('');
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it('falls back to never stuck without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { getByTestId } = render(<Bar />);
    expect(getByTestId('bar').className).toBe('');
  });
});
