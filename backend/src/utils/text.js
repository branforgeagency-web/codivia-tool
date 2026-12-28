// "{n} charts" + { n: 5 } → "5 charts". "chart(s)" follows the number before it.
const fill = (template, values) =>
  String(template)
    .replace(/\{(\w+)\}/g, (m, k) => values[k] ?? m)
    .replace(/(\d+)( [a-z]+)\(s\)/g, (m, n, word) => n + word + (Number(n) === 1 ? '' : 's'));

module.exports = { fill };
