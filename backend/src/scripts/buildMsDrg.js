// Builds the CODIVIA Grouper data file from the public CMS MS-DRG files (run once per grouper version).
//
//   node src/scripts/buildMsDrg.js <definitions-folder> <table5.txt> <version>
//
// <definitions-folder>: the unzipped "ICD-10 MS-DRG Definitions Manual Files" (appendix_A.txt …
//   appendix_F_I.txt), e.g. fy2027-fr-icd10-ms-drg-definitions-manual-files-v44.zip
// <table5.txt>: IPPS final rule Table 5 (weights, GMLOS, AMLOS), tab-separated text,
//   e.g. "CMS-1849-CN Table 5.txt" from fy2027-ipps-fr-table-5.zip
// Download links per version: config/msdrg.js. Output: src/data/msdrg/<version>.json.gz
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const [dir, table5, version] = process.argv.slice(2);
if (!dir || !table5 || !version) {
  console.error('Usage: node src/scripts/buildMsDrg.js <definitions-folder> <table5.txt> <version>');
  process.exit(1);
}
const read = (f) => fs.readFileSync(path.join(dir, f), 'latin1').split(/\r?\n/);
const mdcOf = (m) => (/^pre$/i.test(m) ? '00' : m);
const RANGE = '(\\d{3}(?:-\\d{3})?)';

// ---- Appendix A: every DRG, its MDC and medical (M) / surgical (P) type ----
const drgs = {};
read('appendix_A.txt').forEach((l) => {
  const m = l.match(/^(\d{3}) (\d\d| {2}) {1,2}([MP ]) {1,2}(.+?)\s*$/);
  if (m) drgs[m[1]] = { mdc: m[2].trim() || '00', type: m[3].trim(), title: m[4] };
});

// ---- Table 5: weight (10% cap applied), GMLOS, AMLOS, post-acute transfer and special pay flags ----
fs.readFileSync(table5, 'latin1')
  .split(/\r?\n/)
  .forEach((l) => {
    const c = l.split('\t');
    if (!/^\d{3}$/.test((c[0] || '').trim()) || !drgs[c[0].trim()]) return;
    Object.assign(drgs[c[0].trim()], {
      postAcute: /^y/i.test(c[1]),
      specialPay: /^y/i.test(c[2]),
      weight: Number(c[7]) || null,
      gmlos: Number(c[8]) || null,
      amlos: Number(c[9]) || null,
    });
  });

// ---- Appendix B: diagnosis → MDC + DRG ranges ("06:371-373|25:974-976") ----
const dx = {};
let cur = null;
read('appendix_B.txt').forEach((l) => {
  let m = l.match(new RegExp(`^ (\\S{3,7})\\s+(\\d\\d)\\s+${RANGE}\\s`));
  if (m && m[1] !== 'I10') {
    cur = m[1];
    dx[cur] = [`${m[2]}:${m[3]}`];
    return;
  }
  m = l.match(new RegExp(`^\\s{9,}(\\d\\d)\\s+${RANGE}\\s*$`));
  if (m && cur) dx[cur].push(`${m[1]}:${m[2]}`);
});
Object.keys(dx).forEach((k) => (dx[k] = dx[k].join('|')));

// ---- Appendix C: CC / MCC level, HAC category, PDX exclusion collection; alive-only; DRG exclusions ----
const cc = {};
const pdxColl = {};
const aliveOnly = [];
const drgExcl = {};
let part = 1;
let coll = null;
let exclKey = null;
read('appendix_C.txt').forEach((l) => {
  if (/^Appendix C Part 2/.test(l)) return (part = 2);
  if (/^Appendix C Part 3/.test(l)) return (part = 3);
  if (part === 1) {
    let m = l.match(/^ (\S{3,7})\s+(CC|MCC)\s+(?:(\d\d)\s+)?(\d{4}):\d+ codes/);
    if (m) return (cc[m[1]] = [m[2], m[3] || '', m[4]].join('|'));
    m = l.match(/^PDX collection (\d{4})/);
    if (m) {
      coll = m[1];
      pdxColl[coll] = [];
      return undefined;
    }
    m = l.match(/^ {2}(\S{3,7})\s/);
    if (m && coll) pdxColl[coll].push(m[1]);
    return undefined;
  }
  if (part === 2) {
    const m = l.match(/^ {2}(\S{3,7})\s/);
    if (m) aliveOnly.push(m[1]);
    return undefined;
  }
  const head = l.match(/^MDC \S+ DRGs? ([\d\-, ]+?)\s+[A-Z]/);
  if (head) {
    exclKey = head[1].replace(/\s/g, '');
    drgExcl[exclKey] = drgExcl[exclKey] || [];
    return undefined;
  }
  const m = l.match(/^ {2}(\S{3,7})\s/);
  if (m && exclKey) drgExcl[exclKey].push(m[1]);
  return undefined;
});
Object.keys(pdxColl).forEach((k) => (pdxColl[k] = pdxColl[k].join(',')));
Object.keys(drgExcl).forEach((k) => (drgExcl[k] = drgExcl[k].join(',')));

// ---- Appendix D (surgical hierarchy) and E (procedure → MDC + DRG ranges, OR flag, clusters) ----
const mdcNames = {};
const hierarchy = {};
const proc = {};
const clusters = [];
let sec = 'D';
let mdc = null;
let code = null;
let block = null;
const endBlock = () => {
  if (block && block.codes.length && block.targets.length) clusters.push(`${block.codes.join(',')}=${block.targets.join('|')}`);
  block = null;
};
read('appendix_D_E.txt').forEach((l) => {
  if (/^Procedure Code\/MS-DRG Index/.test(l)) return (sec = 'E1');
  if (/^Procedure Cluster\/MS-DRG Index/.test(l)) return (sec = 'E2');
  if (/^Appendix E Part 3/.test(l)) {
    endBlock();
    return (sec = 'END');
  }
  if (sec === 'D') {
    let m = l.match(/^MDC (\d\d) (.+?)\s*$/);
    if (m) {
      mdc = m[1];
      mdcNames[mdc] = m[2];
      hierarchy[mdc] = [];
      return undefined;
    }
    m = l.match(new RegExp(`^ {2}${RANGE}\\s`));
    if (m && mdc) hierarchy[mdc].push(m[1]);
    return undefined;
  }
  if (sec === 'E1') {
    let m = l.match(new RegExp(`^ {2}([0-9A-Z]{7})([*+]*)\\s+(\\S+)\\s+${RANGE}\\s`));
    if (m) {
      code = m[1];
      proc[code] = { f: (m[2].includes('*') ? 'N' : 'O') + (m[2].includes('+') ? '+' : ''), t: [`${mdcOf(m[3])}:${m[4]}`] };
      return undefined;
    }
    m = l.match(new RegExp(`^\\s{10,}(\\S+)\\s+${RANGE}\\s`));
    if (m && code) proc[code].t.push(`${mdcOf(m[1])}:${m[2]}`);
    return undefined;
  }
  if (sec === 'E2') {
    if (!l.trim()) return endBlock();
    let m = l.match(new RegExp(`^ {2}(?:and )?([0-9A-Z]{7})(?:\\s+(\\S+)\\s+${RANGE}\\s.*)?\\s*$`));
    if (m) {
      if (!/^ {2}and /.test(l)) endBlock();
      block = block || { codes: [], targets: [] };
      block.codes.push(m[1]);
      if (m[2]) block.targets.push(`${mdcOf(m[2])}:${m[3]}`);
      return undefined;
    }
    m = l.match(new RegExp(`^\\s{10,}(\\S+)\\s+${RANGE}\\s`));
    if (m && block) block.targets.push(`${mdcOf(m[1])}:${m[2]}`);
  }
  return undefined;
});
Object.keys(proc).forEach((k) => (proc[k] = proc[k].f + '#' + proc[k].t.join('|')));

// ---- Appendix F: non-extensive O.R. procedures (unrelated O.R. → DRGs 987-989, others 981-983) ----
const nonExtensive = [];
let inF = false;
read('appendix_F_I.txt').forEach((l) => {
  if (/^ONLY OPERATING ROOM PROCEDURES/.test(l)) inF = true;
  else if (/Appendix G/.test(l)) inF = false;
  else if (inF) {
    const m = l.match(/^ {2}([0-9A-Z]{7}) /);
    if (m) nonExtensive.push(m[1]);
  }
});

const data = { version, built: new Date().toISOString().slice(0, 10), drgs, mdcNames, hierarchy, dx, cc, pdxColl, aliveOnly, drgExcl, proc, clusters, nonExtensive: nonExtensive.join(',') };
const out = path.join(__dirname, '..', 'data', 'msdrg', `${version}.json.gz`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(data), { level: 9 }));
const n = (o) => Object.keys(o).length;
console.log(`MS-DRG ${version}: ${n(drgs)} DRGs (${Object.values(drgs).filter((d) => d.weight).length} weighted), ${n(dx)} dx, ${n(cc)} CC/MCC, ${n(pdxColl)} PDX collections, ${aliveOnly.length} alive-only, ${n(drgExcl)} DRG exclusion lists, ${n(proc)} procedures, ${clusters.length} clusters, ${nonExtensive.length} non-extensive OR, ${n(hierarchy)} MDC hierarchies`);
console.log('Wrote', out, (fs.statSync(out).size / 1048576).toFixed(2), 'MB');
