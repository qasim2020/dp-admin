const test = require('node:test');
const assert = require('node:assert');
const { readTestEmailForm, explainMailError } = require('../services/testEmailService');

const form = { to: 'a@example.com', emailHost: 'smtp.example.com', emailPort: '465', emailUser: 'u@example.com', emailPass: 'p' };

test('reads the form and falls back to the username as sender', () => {
    const { mail } = readTestEmailForm(form);
    assert.equal(mail.port, 465);
    assert.equal(mail.fromAddress, 'u@example.com');
});

test('refuses a bad or double recipient and missing settings', () => {
    assert.match(readTestEmailForm({ ...form, to: 'nope' }).error, /valid email/);
    assert.match(readTestEmailForm({ ...form, to: 'a@example.com, b@example.com' }).error, /valid email/);
    assert.match(readTestEmailForm({ ...form, emailPass: '' }).error, /fill in/);
    assert.match(readTestEmailForm(undefined).error, /valid email/);
});

test('explains common mail server problems', () => {
    assert.match(explainMailError({ code: 'EAUTH' }), /username or password/);
    assert.match(explainMailError({ code: 'ETIMEDOUT' }), /host and port/);
    assert.match(explainMailError(new Error('odd')), /odd/);
});
