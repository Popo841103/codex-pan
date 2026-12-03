import test from 'node:test';
import assert from 'node:assert/strict';
import { channelsPage, channelWords, shellWords } from '../web/workspace-ui.js';

const render = (options = {}, lang = 'zh') => channelsPage({
  t: key => channelWords[lang][key] ?? shellWords[lang][key] ?? key,
  esc: value => value.replaceAll('"', '&quot;'),
  ...options,
});

test('channel grid shows six allowed OTA cards and a separate Nobeds card', () => {
  const page = render({ provider: { state: 'channelTrialPending' } });
  const cards = [...page.matchAll(/data-channel-open="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(cards, ['tripcom', 'agoda', 'airbnb', 'booking', 'google', 'hostelworld', 'nobeds']);
  assert.equal((page.match(/未配置/g) || []).length, 6);
  assert.equal((page.match(/仅床位/g) || []).length, 1);
  assert.match(page, /待试运行/);
});

test('OTA cards and details distinguish saved unmapped results from pending checks', () => {
  const room = { roomId: 1, title: 'Synthetic Room', integration: 'Disconnected', mapping: 'unmapped' };
  const disconnected = { connection: 'disconnected', mapping: 'unmapped', rooms: [room] };
  const provider = {
    state: 'channelReadVerified', checkedAt: '2026-01-01T00:00:00.000Z',
    ota: {
      trip: disconnected, agoda: disconnected, airbnb: disconnected, booking: disconnected, hostelworld: disconnected,
      google: { connection: 'notInPayload', mapping: 'unknown', rooms: [] },
    },
  };
  const grid = render({ provider });
  assert.equal((grid.match(/未连接/g) || []).length, 5);
  assert.match(grid, /只读接口未提供 Google Hotels 数据/);
  assert.doesNotMatch(grid, /未配置/);
  for (const selected of ['tripcom', 'agoda', 'airbnb', 'booking', 'hostelworld']) {
    for (const detail of ['channelAccounts', 'channelMapping', 'channelHistory']) {
      const page = render({ selected, detail, canConfigure: true, provider });
      assert.match(page, new RegExp(`data-channel-detail="${detail}" aria-pressed="true"`));
      assert.match(page, /未连接/);
      assert.match(page, /未映射/);
      assert.match(page, /Synthetic Room/);
      assert.match(page, /2026-01-01/);
      assert.match(page, /data-channel-settings/);
      assert.doesNotMatch(page, /暂无数据|<form|data-disconnect|data-authorize/);
    }
  }
  const google = render({ selected: 'google', provider });
  assert.match(google, /只读接口未提供 Google Hotels 数据/);
  assert.doesNotMatch(google, /未连接|未配置|未映射/);
  const staffPage = render({ selected: 'agoda', provider: { state: 'channelTrialPending' } }, 'ms');
  assert.match(staffPage, /Minta pentadbir premis/);
  assert.match(staffPage, /Tiada data/);
  assert.doesNotMatch(staffPage, /data-channel-settings|Belum dipetakan/);
});

test('OTA detail tabs render saved IDs and latest diagnostics', () => {
  const booking = {
    connection: 'connected', mapping: 'mapped', rooms: [{
      roomId: 1, title: 'Synthetic Room', integration: 'Connected', mapping: 'mapped', hotel_id: 12345, room_id: 678, rate_id: 912,
      lastcheck: '2026-01-02T00:00:00Z', lastsend: '2026-01-03T00:00:00Z', lasterror: '[redacted]',
    }],
  };
  const options = { selected: 'booking', provider: { checkedAt: '2026-01-03T00:00:00Z', ota: { booking } } };
  assert.match(render({ ...options, detail: 'channelAccounts' }, 'en'), /Hotel ID <strong>12345/);
  const mapping = render({ ...options, detail: 'channelMapping' }, 'en');
  assert.match(mapping, /OTA room ID <strong>678/);
  assert.match(mapping, /Rate plan ID <strong>912/);
  const history = render({ ...options, detail: 'channelHistory' }, 'en');
  assert.match(history, /Last check <strong>2026-01-02/);
  assert.match(history, /Last send <strong>2026-01-03/);
  assert.match(history, /Last error <strong>Sensitive details withheld/);
});

test('Nobeds detail shows the saved read-check outcome and time', () => {
  const page = render({
    selected: 'nobeds', provider: { state: 'channelTrialIncomplete', checkedAt: '2026-01-01T00:00:00.000Z' },
  }, 'en');
  assert.match(page, /Latest trial run/);
  assert.match(page, /Read check incomplete/);
  assert.match(page, /2026-01-01/);
});
