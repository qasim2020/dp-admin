const test = require('node:test');
const assert = require('node:assert');
const { Types } = require('mongoose');
const { toTicketView } = require('../modules/ticketFields');

const _id = new Types.ObjectId();
const place = { city: 'Stockholm', country_name: 'Sweden' };

test('shows a ticket saved by the website', () => {
    const ticket = toTicketView({ _id, name: 'Sara', comment: 'Hello', meta: JSON.stringify(place) });
    assert.equal(ticket.message, 'Hello');
    assert.equal(ticket.country, 'Stockholm, Sweden');
    assert.deepEqual(ticket.createdAt, _id.getTimestamp());
    assert.equal(ticket.name, 'Sara');
});

test('keeps the older field names and dates', () => {
    const created_at = new Date('2024-12-12');
    const ticket = toTicketView({ _id, message: 'Hi', country: 'Norway', created_at });
    assert.equal(ticket.message, 'Hi');
    assert.equal(ticket.country, 'Norway');
    assert.equal(ticket.createdAt, created_at);
});

test('survives missing or broken details', () => {
    for (const meta of [undefined, '', 'not json', 'null', JSON.stringify(JSON.stringify({}))]) {
        assert.equal(toTicketView({ _id, meta }).country, '');
    }
    assert.equal(toTicketView({ _id, meta: JSON.stringify(JSON.stringify(place)) }).country, 'Stockholm, Sweden');
    assert.equal(toTicketView({ _id }).message, '');
});
