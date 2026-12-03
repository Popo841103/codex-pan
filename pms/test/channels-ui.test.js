import test from 'node:test';
import assert from 'node:assert/strict';
import { channelsPage, channelWords, shellWords } from '../web/workspace-ui.js';

const render = (options = {}, lang = 'zh') => channelsPage({
  t: key => channelWords[lang][key] ?? shellWords[lang][key] ?? key,
  esc: value => value.replaceAll('"', '&quot;'),
  ...options,
});

test('channel grid shows six allowed OTA cards and a separate Nobeds card', () => {
  const page = render({ provider: { state: 'channelReadVerified' } });
  const cards = [...page.matchAll(/data-channel-open="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(cards, ['tripcom', 'agoda', 'airbnb', 'booking', 'google', 'hostelworld', 'nobeds']);
  assert.equal((page.match(/未配置/g) || []).length, 6);
  assert.equal((page.match(/仅床位/g) || []).length, 1);
  assert.match(page, /上次只读检查通过/);
});

test('OTA details stay empty after a Nobeds read check and point to scoped settings', () => {
  for (const selected of ['tripcom','agoda','airbnb','booking','google','hostelworld']) {
    for (const detail of ['channelAccounts', 'channelMapping', 'channelHistory']) {
      const page = render({
        selected, detail, canConfigure: true,
        provider: { state: 'channelReadVerified', checkedAt: '2026-01-01T00:00:00.000Z' },
      });
      assert.match(page, new RegExp(`data-channel-detail="${detail}" aria-pressed="true"`));
      assert.match(page, /未连接/);
      assert.match(page, /暂无数据/);
      assert.match(page, /data-channel-settings/);
      assert.doesNotMatch(page, /上次只读检查通过|2026-01-01|<form|data-disconnect|data-authorize/);
    }
  }
  const staffPage = render({ selected: 'agoda' }, 'ms');
  assert.match(staffPage, /Minta pentadbir premis/);
  assert.doesNotMatch(staffPage, /data-channel-settings/);
});

test('Nobeds detail shows the saved read-check outcome and time', () => {
  const page = render({
    selected: 'nobeds', provider: { state: 'channelTrialIncomplete', checkedAt: '2026-01-01T00:00:00.000Z' },
  }, 'en');
  assert.match(page, /Latest trial run/);
  assert.match(page, /Read check incomplete/);
  assert.match(page, /2026-01-01/);
});
