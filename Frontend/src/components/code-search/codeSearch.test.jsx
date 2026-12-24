// Code Search menu, ICD-10-CM book, PCS book / builder, CPT / HCPCS browse.
// The API is answered by the real backend config + data utilities (no server, no database).
import React from 'react';
import { createRequire } from 'module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const require = createRequire(import.meta.url);
const BE = '../../../../backend/src/';
const { CODE_SEARCH_NAV, ICD_BOOK_TEXT } = require(BE + 'config/icdBook.js');
const { PCS_BOOK_TEXT } = require(BE + 'config/pcs.js');
const { CODE_BOOKS, CODE_BOOK_TEXT } = require(BE + 'config/codeBooks.js');
const icdBook = require(BE + 'utils/icdBook.js');
const { pcsBook, pcsStep } = require(BE + 'utils/pcsTables.js');
const { pcsReference } = require(BE + 'utils/pcsReference.js');

const api = { fail: 0 }; // number of /codes/browse calls to fail
const fakeGet = vi.fn(async (url, opts = {}) => {
  const p = (opts && opts.params) || {};
  const notFound = () => Promise.reject(Object.assign(new Error('Not found'), { status: 404 }));
  if (url === '/codes/browse') {
    if (api.fail > 0) {
      api.fail--;
      return Promise.reject(Object.assign(new Error('Server down'), { status: 503 }));
    }
    return {
      nav: CODE_SEARCH_NAV,
      text: ICD_BOOK_TEXT,
      book: icdBook.contents(),
      pcsText: PCS_BOOK_TEXT,
      codeBooks: CODE_BOOKS,
      codeBookText: CODE_BOOK_TEXT,
    };
  }
  let m;
  if ((m = url.match(/^\/codes\/icd-book\/chapters\/(.+)$/))) return icdBook.chapter(decodeURIComponent(m[1])) || notFound();
  if ((m = url.match(/^\/codes\/icd-book\/sections\/(.+)$/))) return icdBook.section(decodeURIComponent(m[1])) || notFound();
  if ((m = url.match(/^\/codes\/icd-book\/find\/(.+)$/))) return icdBook.find(decodeURIComponent(m[1])) || notFound();
  if (url === '/codes/icd-builder') return icdBook.buildStep(p.at || '') || notFound();
  if (url === '/codes/pcs-book') return pcsBook(p.prefix || '') || notFound();
  if ((m = url.match(/^\/codes\/pcs-ref\/(.+)$/))) return pcsReference(decodeURIComponent(m[1]), p);
  if (url === '/codes/pcs-builder') return { ...pcsStep(p.prefix || '', p.date || ''), text: {} };
  return notFound();
});
vi.mock('../../services/apiHelper.js', () => ({ get: (...a) => fakeGet(...a) }));
// The index / notes / table data files are big browser scripts: empty here.
vi.mock('../../services/codeDb.js', () => ({
  loadB64Json: async () => [],
  loadIcdEIndex: async () => [],
  loadIcdIndex: async () => [],
  loadIcdNotes: async () => ({}),
}));

const CODE_DB = [
  [0, 'S7001XA', 'S70.01XA', 'Contusion of right hip, initial encounter', 1],
  [1, '0SR9019', '0SR9019', 'Replacement of Right Hip Joint', 1],
  [2, '45378', '45378', 'Colonoscopy, flexible; diagnostic', 1],
  [2, '11045', '11045', 'Debridement, subcutaneous tissue; each additional 20 sq cm (List separately in addition to code for primary procedure)', 1],
  [2, '99213', '99213', 'Office or other outpatient visit, established patient', 1],
  [3, 'J1885', 'J1885', 'Injection, ketorolac tromethamine, per 15 mg', 1],
  [3, 'E0110', 'E0110', 'Crutches, forearm', 1],
];

let errors;
beforeEach(() => {
  api.fail = 0;
  fakeGet.mockClear();
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...a) => errors.push(a.map(String).join(' ')));
  Element.prototype.scrollIntoView = vi.fn();
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function renderSearch(props = {}) {
  // fresh module per test: the menu request is cached per page load
  vi.resetModules();
  const { FindACode } = await import('./FindACode.jsx');
  const onInsert = vi.fn();
  const utils = render(<FindACode codeDB={CODE_DB} dbStatus="ready" onInsert={onInsert} {...props} />);
  await screen.findByText(ICD_BOOK_TEXT.homeTitle);
  return { ...utils, onInsert };
}
// code-set card on the first page
const card = (name) => screen.getByRole('button', { name: new RegExp('^' + name) });
const openSet = async (name) => {
  await act(async () => fireEvent.click(card(name)));
  await screen.findByRole('button', { name: new RegExp(ICD_BOOK_TEXT.home) });
};
const tab = (name) => screen.getByRole('tab', { name });

describe('Code Search: code-set list → one set per page', () => {
  it('first page shows only the code sets; a set page shows only that set and its tools', async () => {
    await renderSearch();
    for (const set of CODE_SEARCH_NAV) expect(card(set.label)).toBeTruthy();
    expect(screen.queryByRole('tab')).toBeNull(); // no tools yet
    await openSet('ICD-10-CM');
    expect(tab('Browse ICD-10-CM Book').getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('button', { name: /^ICD-10-PCS/ })).toBeNull(); // other sets hidden
    expect(screen.queryByRole('tab', { name: 'Browse CPT' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: new RegExp(ICD_BOOK_TEXT.home) }));
    expect(await screen.findByText(ICD_BOOK_TEXT.homeTitle)).toBeTruthy();
  });

  it('the code-set page lists only the code sets, no tools', async () => {
    await renderSearch();
    expect(screen.queryByRole('button', { name: 'Build ICD-10-PCS Code' })).toBeNull();
    expect(document.querySelectorAll('.cs-card').length).toBe(CODE_SEARCH_NAV.length);
  });

  it('every set and tool opens without crashing or scrolling the page', async () => {
    const { unmount } = await renderSearch();
    for (const set of CODE_SEARCH_NAV) {
      await openSet(set.label);
      for (const t of set.tools) {
        if (set.tools.length > 1) await act(async () => fireEvent.click(tab(t.label)));
        expect(tab(t.label).getAttribute('aria-selected')).toBe('true');
        await act(async () => {});
      }
      await act(async () => fireEvent.click(screen.getByRole('button', { name: new RegExp(ICD_BOOK_TEXT.home) })));
    }
    unmount();
    expect(errors.filter((e) => /destroy is not a function|Rendered (more|fewer) hooks|change in the order of Hooks/.test(e))).toEqual([]);
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled(); // clicking never jumps
  });

  it('on the page, the URL picks the set and tool, and a tool click updates the URL', async () => {
    vi.resetModules();
    const { FindACode } = await import('./FindACode.jsx');
    const onRoute = vi.fn();
    const { rerender } = render(
      <FindACode codeDB={CODE_DB} dbStatus="ready" route={{ set: 'pcs', tool: 'pcsbuild' }} onRoute={onRoute} />,
    );
    expect(await screen.findByText(PCS_BOOK_TEXT.buildTitle, { exact: false })).toBeTruthy();
    await act(async () => fireEvent.click(tab('Search ICD-10-PCS Code')));
    expect(onRoute).toHaveBeenLastCalledWith('pcs', 'pcs', true);
    // unknown set in the URL → back to the list
    onRoute.mockClear();
    rerender(<FindACode codeDB={CODE_DB} dbStatus="ready" route={{ set: 'nope', tool: null }} onRoute={onRoute} />);
    await waitFor(() => expect(onRoute).toHaveBeenCalledWith(null, null, true));
  });

  it('falls back to a message with Retry when the menu cannot load, and recovers', async () => {
    api.fail = 1;
    vi.resetModules();
    const { FindACode } = await import('./FindACode.jsx');
    render(<FindACode codeDB={CODE_DB} dbStatus="ready" />);
    const retry = await screen.findByRole('button', { name: 'Retry' });
    await act(async () => fireEvent.click(retry));
    expect(await screen.findByText(ICD_BOOK_TEXT.homeTitle)).toBeTruthy();
  });

  it('shows the "not installed" message when the server has no ICD-10-CM book', async () => {
    fakeGet.mockImplementationOnce(async () => ({
      nav: CODE_SEARCH_NAV,
      text: ICD_BOOK_TEXT,
      book: { available: false },
      pcsText: PCS_BOOK_TEXT,
      codeBooks: CODE_BOOKS,
      codeBookText: CODE_BOOK_TEXT,
    }));
    await renderSearch();
    await openSet('ICD-10-CM');
    expect(await screen.findByText(ICD_BOOK_TEXT.unavailable)).toBeTruthy();
  });
});

describe('ICD-10-CM book', () => {
  it('opens chapter → section → nested codes and builds a 7th-character code', async () => {
    const { onInsert } = await renderSearch();
    await openSet('ICD-10-CM');
    fireEvent.click(await screen.findByText('Injury, poisoning and certain other consequences of external causes'));
    fireEvent.click(await screen.findByText('Injuries to the hip and thigh'));
    fireEvent.click(await screen.findByText('Superficial injury of hip and thigh'));
    fireEvent.click(await screen.findByText('Contusion of hip'));
    fireEvent.click(await screen.findByText('Contusion of right hip'));
    expect(await screen.findByText('S70.01XA')).toBeTruthy();
    const bar = screen.getByText('S70.01XA').closest('.ib-use');
    fireEvent.click(within(bar).getByRole('button', { name: 'Use code' }));
    expect(onInsert).toHaveBeenCalledWith(CODE_DB[0]); // the real database row
  });

  it('"Go to a code" opens the section at that code; an unknown code shows a message', async () => {
    await renderSearch();
    await openSet('ICD-10-CM');
    const box = await screen.findByPlaceholderText(ICD_BOOK_TEXT.findPlaceholder);
    fireEvent.change(box, { target: { value: 'ZZ9.9' } });
    fireEvent.submit(box.closest('form'));
    expect(await screen.findByText(ICD_BOOK_TEXT.notFound)).toBeTruthy();
    fireEvent.change(box, { target: { value: 's72.001a' } });
    fireEvent.submit(box.closest('form'));
    await waitFor(() => expect(document.querySelector('.ib-row.focus')?.dataset.code).toBe('S72.001'));
  });

  it('shows the error with no crash when a section cannot load', async () => {
    await renderSearch();
    await openSet('ICD-10-CM');
    fakeGet.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('Server down'), { status: 503 })));
    fireEvent.click(await screen.findByText('Neoplasms'));
    await waitFor(() => expect(document.querySelector('.ib-err.block')).toBeTruthy());
  });
});

describe('ICD-10-CM builder', () => {
  const B = ICD_BOOK_TEXT.build;
  const pick = async (label) => fireEvent.click((await screen.findByText(label)).closest('button'));

  it('chapter → section → category → characters → 7th character → Use code', async () => {
    const { onInsert } = await renderSearch();
    await openSet('ICD-10-CM');
    await act(async () => fireEvent.click(tab('Build ICD-10-CM Code')));
    expect(await screen.findByText(new RegExp(B.steps.chapter))).toBeTruthy();
    await pick('Injury, poisoning and certain other consequences of external causes');
    await pick('Injuries to the hip and thigh');
    await pick('Superficial injury of hip and thigh');
    await pick('S70.0');
    // each step names the character it fills and what it decides; differing words are marked
    expect(await screen.findByText(new RegExp(B.charStep.replace('{pos}', '5').replace('{axis}', 'Laterality')))).toBeTruthy();
    expect([...document.querySelectorAll('.bd-opts mark')].map((m) => m.textContent)).toContain('right');
    await pick('S70.01');
    expect(await screen.findByText(new RegExp(B.charStep.replace('{pos}', '7').replace('{axis}', 'Episode of care')))).toBeTruthy();
    expect([...document.querySelectorAll('.bd-chars .pb-ch span')].map((x) => x.textContent)).toEqual(['S70', '0', '1', '?']);
    await pick('initial encounter');
    expect(await screen.findByText(new RegExp(B.done))).toBeTruthy();
    expect(screen.getAllByText(B.placeholder).length).toBeGreaterThan(0);
    // code report: structure, every note from the chapter down, the other 7th characters
    expect(screen.getByText(B.structure)).toBeTruthy();
    expect([...document.querySelectorAll('.bd-struct tbody td.c')].map((x) => x.textContent)).toEqual(['S70', '0', '1', 'X', 'A']);
    expect(screen.getByText(B.notesAll)).toBeTruthy();
    expect(screen.getByText(B.alternatives)).toBeTruthy();
    expect(screen.getByText('S70.01XD')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use code' }));
    expect(onInsert).toHaveBeenCalledWith(CODE_DB[0]);
    // Back from the finished code returns to the 7th-character choice
    fireEvent.click(screen.getByRole('button', { name: B.back }));
    expect(await screen.findByText(new RegExp(B.charStep.replace('{pos}', '7').replace('{axis}', 'Episode of care')))).toBeTruthy();
  });

  it('starts from a typed code, fills the X placeholder, and opens the code in the book', async () => {
    await renderSearch();
    await openSet('ICD-10-CM');
    await act(async () => fireEvent.click(tab('Build ICD-10-CM Code')));
    const box = await screen.findByPlaceholderText(B.start);
    fireEvent.change(box, { target: { value: 't07' } });
    fireEvent.submit(box.closest('form'));
    await pick('initial encounter');
    expect(await screen.findByText('T07.XXXA')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: B.openInBook }));
    await waitFor(() => expect(document.querySelector('.ib-row.focus')?.dataset.code).toBe('T07'));
    expect(tab('Browse ICD-10-CM Book').getAttribute('aria-selected')).toBe('true');
  });

  it('an unknown starting code shows a message and Start over', async () => {
    await renderSearch();
    await openSet('ICD-10-CM');
    await act(async () => fireEvent.click(tab('Build ICD-10-CM Code')));
    const box = await screen.findByPlaceholderText(B.start);
    fireEvent.change(box, { target: { value: 'Q99Z9' } });
    fireEvent.submit(box.closest('form'));
    expect(await screen.findByText(B.invalid)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: B.restart })[0]);
    expect(await screen.findByText(new RegExp(B.steps.chapter))).toBeTruthy();
  });
});

describe('ICD-10-PCS', () => {
  it('book table → builder → a complete 7-character code', async () => {
    const { onInsert } = await renderSearch();
    await openSet('ICD-10-PCS');
    fireEvent.click(tab('ICD-10-PCS Tables'));
    fireEvent.click(await screen.findByText('Medical and Surgical'));
    fireEvent.click(await screen.findByText('Lower Joints'));
    fireEvent.click(await screen.findByText('Replacement'));
    fireEvent.click(await screen.findByRole('button', { name: PCS_BOOK_TEXT.build }));
    const pickAny = async (label) => fireEvent.click((await screen.findAllByText(label))[0].closest('button'));
    await pickAny('Hip Joint, Right');
    await pickAny('Open');
    await pickAny('Synthetic Substitute, Metal');
    await pickAny('Cemented');
    expect(await screen.findByText(PCS_BOOK_TEXT.done)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use code' }));
    expect(onInsert.mock.calls[0][0][0]).toBe(1);
    expect(onInsert.mock.calls[0][0][2]).toMatch(/^0SR9[0-9A-Z]{3}$/);
  });

  const R = PCS_BOOK_TEXT.ref;
  it('tools follow the book: guidelines, index (default), tables, … appendices', async () => {
    await renderSearch();
    await openSet('ICD-10-PCS');
    const labels = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(labels.slice(0, 3)).toEqual(['ICD-10-PCS Guidelines', 'Alphabetic Index', 'ICD-10-PCS Tables']);
    expect(labels).toEqual(expect.arrayContaining(['Definitions', 'Body Part Key', 'Device Key', 'Substance Key', 'Device Aggregation Table']));
    expect(tab('Alphabetic Index').getAttribute('aria-selected')).toBe('true');
    expect(await screen.findByText(R.index.title)).toBeTruthy();
  });

  it('index term → table with the body part marked → the guidelines for that root operation', async () => {
    await renderSearch();
    await openSet('ICD-10-PCS');
    fireEvent.change(await screen.findByPlaceholderText(R.index.search), { target: { value: 'cholecystectomy' } });
    fireEvent.click(await screen.findByRole('button', { name: '0FT4' }));
    expect(await screen.findByText('Hepatobiliary System and Pancreas')).toBeTruthy();
    expect(document.querySelector('.pb-val.mark').textContent).toMatch(/Gallbladder/);
    const chip = await screen.findByRole('button', { name: 'B3.8' });
    fireEvent.click(chip);
    expect(await screen.findByText('Excision vs. Resection')).toBeTruthy();
    expect(tab('ICD-10-PCS Guidelines').getAttribute('aria-selected')).toBe('true');
  });

  it('Back returns to the screen left, as it was; a tool chip always opens a fresh screen', async () => {
    await renderSearch();
    await openSet('ICD-10-PCS');
    fireEvent.change(await screen.findByPlaceholderText(R.index.search), { target: { value: 'cholecystectomy' } });
    fireEvent.click(await screen.findByRole('button', { name: '0FT4' }));
    await screen.findByText('Hepatobiliary System and Pancreas');
    // table → builder → back to the table → back to the index with the search kept
    fireEvent.click(screen.getByRole('button', { name: PCS_BOOK_TEXT.build }));
    await screen.findByRole('button', { name: PCS_BOOK_TEXT.backChar });
    fireEvent.click(screen.getByRole('button', { name: PCS_BOOK_TEXT.backTo.replace('{tool}', 'ICD-10-PCS Tables') }));
    await screen.findByText('Hepatobiliary System and Pancreas');
    fireEvent.click(screen.getByRole('button', { name: PCS_BOOK_TEXT.backTo.replace('{tool}', 'Alphabetic Index') }));
    expect((await screen.findByPlaceholderText(R.index.search)).value).toBe('cholecystectomy');
    expect(await screen.findByRole('button', { name: '0FT4' })).toBeTruthy();
    // the Build chip starts empty, not at the last code
    fireEvent.click(tab('Build ICD-10-PCS Code'));
    expect(await screen.findByText('Medical and Surgical')).toBeTruthy();
    expect(screen.queryByRole('button', { name: PCS_BOOK_TEXT.restart })).toBeNull();
    // in the table, "Back" goes up one level
    fireEvent.click(tab('ICD-10-PCS Tables'));
    fireEvent.click(await screen.findByText('Medical and Surgical'));
    await screen.findByText('Lower Joints');
    fireEvent.click(screen.getByRole('button', { name: PCS_BOOK_TEXT.up }));
    expect(await screen.findByText(PCS_BOOK_TEXT.contents)).toBeTruthy();
  });

  it('index "use" entry opens the Body Part Key at that term', async () => {
    await renderSearch();
    await openSet('ICD-10-PCS');
    fireEvent.click(await screen.findByRole('button', { name: 'Esophagus, Lower' }));
    await waitFor(() => expect(document.querySelector('.ib-title').textContent).toBe(R.keys.bodyPart.title));
    expect(screen.getByLabelText(R.filter).value).toBe('Abdominal esophagus');
    expect(await screen.findByText('Abdominal esophagus')).toBeTruthy();
  });

  it('guidelines render rule tables; definitions show the root operations', async () => {
    await renderSearch();
    await openSet('ICD-10-PCS');
    fireEvent.click(tab('ICD-10-PCS Guidelines'));
    expect(await screen.findByText('Detachment procedures of extremities')).toBeTruthy();
    expect(screen.getAllByText('Partial 5th Ray').length).toBeGreaterThan(0);
    fireEvent.click(tab('Definitions'));
    expect(await screen.findByText(R.definitions.title)).toBeTruthy();
    expect(await screen.findByText(/Cutting out or off, without replacement, a portion of a body part/)).toBeTruthy();
    fireEvent.click(tab('Device Aggregation Table'));
    expect(await screen.findByText(R.aggregation.cols.parent)).toBeTruthy();
  });
});

describe('CPT / HCPCS browse', () => {
  it('groups codes by range and finds a code', async () => {
    const { onInsert } = await renderSearch();
    await openSet('CPT');
    expect(await screen.findByText('Surgery')).toBeTruthy();
    const box = screen.getByPlaceholderText(/45378/);
    fireEvent.change(box, { target: { value: '45378' } });
    fireEvent.submit(box.closest('form'));
    expect(await screen.findByText('Colonoscopy, flexible; diagnostic')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use code' }));
    expect(onInsert).toHaveBeenCalledWith(CODE_DB[2]);
  });

  it('marks CPT add-on codes', async () => {
    await renderSearch();
    await openSet('CPT');
    fireEvent.click(await screen.findByText('Surgery'));
    fireEvent.click(await screen.findByText('Integumentary System'));
    expect(await screen.findByText(CODE_BOOK_TEXT.addOn)).toBeTruthy();
  });

  it('opens a 100-code block of a big range', async () => {
    const many = Array.from({ length: 160 }, (_, i) => [2, String(10030 + i), String(10030 + i), 'Test code ' + i, 1]);
    await renderSearch({ codeDB: [...CODE_DB, ...many] });
    await openSet('CPT');
    fireEvent.click(await screen.findByText('Surgery'));
    fireEvent.click(await screen.findByText('Integumentary System'));
    fireEvent.click(screen.getAllByText(/^Codes 10/)[0]);
    expect(await screen.findByText('Test code 0')).toBeTruthy();
    expect(errors.join('')).not.toMatch(/UI error/);
  });

  it('waits for the code database instead of failing', async () => {
    await renderSearch({ dbStatus: 'loading', codeDB: null });
    await openSet('CPT');
    expect(await screen.findByText(CODE_BOOK_TEXT.loading)).toBeTruthy();
  });

  it('HCPCS letters list only letters that have codes', async () => {
    await renderSearch();
    await openSet('HCPCS Level II');
    expect(await screen.findByText('Durable Medical Equipment')).toBeTruthy();
    expect(screen.queryByText('Dental Procedures')).toBeNull();
  });
});
