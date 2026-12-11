const { EMAIL_BRAND: B, EMAIL_THEME: T } = require('../config/emails');

// Reusable email layout: any email = heading, intro, detail rows, optional blocks, next step, button.
// Returns { html, text } (both parts, so every mail app shows it). All values are escaped.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fill = (template, vars) => String(template).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
const cut = (s, n) => (String(s || '').length > n ? `${String(s).slice(0, n - 1)}…` : String(s || '')).trim();

// blocks: [{ title, text }] or [{ title, list: [] }]; link: { href, label } (left out when no href).
const renderEmail = ({ heading, intro, rows = [], blocks = [], next, link }) => {
  const shown = blocks.filter((b) => b.text || (b.list && b.list.length));
  const button = link && link.href ? link : null;

  const text = [
    intro,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ...shown.flatMap((b) => ['', `${b.title}:`, ...(b.list ? b.list.map((l) => `- ${l}`) : [b.text])]),
    '',
    next,
    ...(button ? [button.href] : []),
    '',
    B.signoff,
    B.team,
    '',
    B.footer,
  ].join('\n');

  const p = (style, body) => `<p style="margin:0 0 16px;font-size:14px;${style}">${body}</p>`;
  const td = `padding:6px 12px;border-bottom:1px solid ${T.border};font-size:14px;`;
  const block = (b) =>
    p('margin-bottom:4px;font-weight:bold', esc(b.title)) +
    (b.list
      ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:14px">${b.list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
      : p(`white-space:pre-line;background:${T.panel};padding:10px 12px;border-left:3px solid ${T.primary}`, esc(b.text)));

  const html = `<!DOCTYPE html><html><body style="margin:0;background:${T.page};font-family:Arial,Helvetica,sans-serif;color:${T.text}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:${T.card};border-radius:8px;overflow:hidden">
<tr><td style="background:${T.primary};color:${T.onPrimary};padding:16px 24px;font-size:20px;font-weight:bold">${esc(B.name)}</td></tr>
<tr><td style="padding:24px">
<h2 style="margin:0 0 12px;font-size:18px">${esc(heading)}</h2>
${p('', esc(intro))}
${rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${T.border};border-radius:6px;margin-bottom:16px">${rows.map(([k, v]) => `<tr><td style="${td}color:${T.muted};width:35%">${esc(k)}</td><td style="${td}font-weight:bold">${esc(v)}</td></tr>`).join('')}</table>` : ''}
${shown.map(block).join('')}
${p('', esc(next))}
${button ? p('', `<a href="${esc(button.href)}" style="background:${T.primary};color:${T.onPrimary};text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block">${esc(button.label)}</a>`) : ''}
${p('margin:0', `${esc(B.signoff)}<br>${esc(B.team)}`)}
</td></tr>
<tr><td style="padding:12px 24px;background:${T.panel};color:${T.muted};font-size:12px">${esc(B.footer)}</td></tr>
</table></td></tr></table></body></html>`;

  return { html, text };
};

module.exports = { renderEmail, fill, cut, esc };
