const test = require('node:test');
const assert = require('node:assert');
const { today, readNoticeForm, getNoticeStatus } = require('../modules/noticeFields');

test('accepts website pages, web addresses and no link', () => {
    const link = (value) => readNoticeForm({ text: 'Hi', link: value }).notice?.link;
    assert.equal(link('/event/camp'), '/event/camp');
    assert.equal(link('forms.gle/abc'), 'https://forms.gle/abc');
    assert.equal(link(''), '');
    assert.equal(link('javascript:alert(1)'), undefined);
    assert.equal(link('//evil.example'), undefined);
});

test('refuses empty or long text and dates in the wrong order', () => {
    assert.ok(readNoticeForm({ text: ' ' }).error);
    assert.ok(readNoticeForm({ text: 'x'.repeat(201) }).error);
    assert.ok(readNoticeForm({ text: 'Hi', startDate: '2026-12-31', endDate: '2026-12-30' }).error);
    assert.ok(readNoticeForm({ text: 'Hi', startDate: '2026-02-31' }).error);
});

test('reads the link text and limits its length', () => {
    assert.equal(readNoticeForm({ text: 'Hi', linkText: ' Register  now ' }).notice.linkText, 'Register now');
    assert.ok(readNoticeForm({ text: 'Hi', linkText: 'x'.repeat(41) }).error);
});

test('works out the status, with both days included', () => {
    const status = (fields) => getNoticeStatus({ isActive: true, ...fields }, '2026-12-27').key;
    assert.equal(status({}), 'showing');
    assert.equal(status({ startDate: '2026-12-27', endDate: '2026-12-27' }), 'showing');
    assert.equal(status({ startDate: '2026-12-28' }), 'scheduled');
    assert.equal(status({ endDate: '2026-12-26' }), 'ended');
    assert.equal(status({ isActive: false }), 'off');
});

test('uses the day in Sweden', () => {
    assert.equal(today(new Date('2026-12-27T23:30:00Z')), '2026-12-28');
});
