const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const api = {
  ChromeUtils: { importESModule: () => ({}) },
  ExtensionCommon: { ExtensionAPI: class {} },
};
vm.runInNewContext(fs.readFileSync(`${__dirname}/../experiment.js`, 'utf8'), api);

test('fractional offsets and date boundaries are relative to the calendar', () => {
  const rows = api.buildRows(Date.UTC(2026, 0, 1), 'Asia/Kathmandu', [
    { zone: 'America/New_York' }, { zone: 'Australia/Adelaide' },
  ]);
  assert.equal(rows[0][0].detail, '2025-12-31 13:15');
  assert.equal(rows[0][0].delta, '-1');
  assert.equal(rows[23][1].detail, '2026-01-02 03:45');
  assert.equal(rows[23][1].delta, '+1');
});

test('spring gap and autumn repetition in the calendar zone', () => {
  const ny = month => api.buildRows(Date.UTC(2026, month, month === 2 ? 8 : 1),
    'America/New_York', [{ zone: 'UTC' }]);
  const spring = ny(2);
  assert.equal(spring[1][0].time, '06:00');
  assert.equal(spring[2][0].time, '—');
  assert.equal(spring[3][0].time, '07:00');
  assert.equal(ny(10)[1][0].detail, '2026-11-01 05:00 or 2026-11-01 06:00');
});

test('target DST changes during the day', () => {
  const rows = api.buildRows(Date.UTC(2026, 2, 29), 'UTC', [{ zone: 'Europe/London' }]);
  assert.equal(rows[0][0].time, '00:00');
  assert.equal(rows[1][0].time, '02:00');
});
