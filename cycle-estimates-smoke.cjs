const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('script.js', 'utf8');
const start = source.indexOf('function cycleIntervals()');
const end = source.indexOf('function renderOverview()', start);
assert.ok(start >= 0 && end > start, 'cycle estimate functions are present');
const estimateSource = source.slice(start, end);
const helpers = new Function('cycles', 'parseDate', 'dateISO', 'offsetDays', `
  ${estimateSource}
  return { cycleIntervals, averages, estimateReadiness, prediction };
`);
const parseDate = value => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};
const dateISO = value => {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const offsetDays = (a, b) => Math.round((parseDate(dateISO(a)) - parseDate(dateISO(b))) / 86400000);
const cycles = [
  { start_date: '2026-10-04', end_date: '2026-10-07' },
  { start_date: '2026-11-02', end_date: '2026-11-05' },
  { start_date: '2026-11-30', end_date: '2026-12-03' },
];
const model = helpers(cycles, parseDate, dateISO, offsetDays);
assert.deepEqual(model.cycleIntervals(), [29, 28]);
assert.deepEqual(model.averages(), { mean: 29, count: 2 });
const forecast = model.prediction();
assert.equal(dateISO(forecast.next), '2026-12-29');
assert.equal(dateISO(forecast.ovulation), '2026-12-15');
assert.equal(dateISO(forecast.fertileStart), '2026-12-10');
assert.equal(dateISO(forecast.fertileEnd), '2026-12-16');
const oneEntry = helpers([cycles[0]], parseDate, dateISO, offsetDays);
assert.equal(oneEntry.averages(), null);
assert.match(oneEntry.estimateReadiness(), /2 usable cycle intervals/);
assert.match(oneEntry.estimateReadiness(), /dry days do not need to be entered/);
const twoStarts = helpers(cycles.slice(0, 2), parseDate, dateISO, offsetDays);
assert.equal(twoStarts.averages(), null);
assert.match(twoStarts.estimateReadiness(), /add 1 more period start date/);
console.log('CYCLE ESTIMATE TESTS PASSED');
