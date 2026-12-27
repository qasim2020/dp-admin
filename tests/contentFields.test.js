// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const { getUniqueSlug, toHtml, toPercent, toWebLink } = require('../modules/contentFields');

test('slugs are unique and never empty', async () => {
    const taken = ['asa-berg', 'asa-berg-1', 'member'];
    const Model = { exists: async ({ slug }) => taken.includes(slug) };
    assert.equal(await getUniqueSlug(Model, 'Åsa  Berg!', 'member'), 'asa-berg-2');
    assert.equal(await getUniqueSlug(Model, 'آمنہ', 'member'), 'member-1');
});

test('percent comes from free text amounts', () => {
    assert.equal(toPercent('2000 Families', '5000 Families'), '40');
    assert.equal(toPercent('28 cases', '200 cases'), '14');
    assert.equal(toPercent('10 000 kr', '1.500 kr'), '100');
    assert.equal(toPercent('1,5 tons', '3 tons'), '50');
    assert.equal(toPercent('0', '20'), '0');
    assert.equal(toPercent('Many', '20'), '');
    assert.equal(toPercent('5', ''), '');
});

test('plain text becomes paragraphs and HTML is kept', () => {
    assert.equal(toHtml('One\n\nTwo'), '<p>One</p><p>Two</p>');
    assert.equal(toHtml('<p>One</p>'), '<p>One</p>');
});

test('web links get a scheme and other text is refused', () => {
    assert.equal(toWebLink('linkedin.com/in/someone'), 'https://linkedin.com/in/someone');
    assert.equal(toWebLink('https://x.com/@someone'), 'https://x.com/@someone');
    assert.equal(toWebLink(''), '');
    assert.equal(toWebLink('javascript:alert(1)'), null);
    assert.equal(toWebLink('@someone'), null);
});
