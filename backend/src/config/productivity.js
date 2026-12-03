// Coder productivity on My Progress (like a coding productivity report): from the time recorded on
// each submitted chart (ChartWork.timeSpent, seconds). `recentDays`: the "last N days" window.
const PRODUCTIVITY = Object.freeze({
  recentDays: 7,
  title: 'Productivity',
  tiles: [
    { key: 'submitted', label: 'Charts Submitted', sub: 'with time recorded' },
    { key: 'avgMinutes', label: 'Avg Time per Chart', sub: 'minutes' },
    { key: 'perHour', label: 'Charts per Hour', sub: 'coding pace' },
    { key: 'recent', label: 'Last {days} Days', sub: 'charts submitted' },
  ],
});

module.exports = { PRODUCTIVITY };
