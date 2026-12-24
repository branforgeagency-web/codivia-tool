import { describe, expect, it, vi } from 'vitest';
import { reveal } from './reveal.js';

const el = (top, bottom) => ({ getBoundingClientRect: () => ({ top, bottom }), scrollIntoView: vi.fn() });

describe('reveal (scroll only when out of sight)', () => {
  it('leaves a visible element alone', () => {
    const e = el(200, 260);
    reveal(e, 'center');
    expect(e.scrollIntoView).not.toHaveBeenCalled();
  });
  it('scrolls an element above the top or below the screen', () => {
    const under = el(-40, -10);
    reveal(under, 'center');
    expect(under.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    const below = el(window.innerHeight + 10, window.innerHeight + 40);
    reveal(below);
    expect(below.scrollIntoView).toHaveBeenCalled();
  });
  it('a new page whose top is on screen keeps the scroll; scrolled past, it comes back', () => {
    const onScreen = el(10, 3000);
    reveal(onScreen, 'start');
    expect(onScreen.scrollIntoView).not.toHaveBeenCalled();
    const past = el(-400, 2000);
    reveal(past, 'start');
    expect(past.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });
  it('ignores missing elements', () => {
    expect(() => reveal(null)).not.toThrow();
  });
});
