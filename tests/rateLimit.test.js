// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const { visitorKey, createLimiter } = require('../middleware/rateLimit');

const key = (remoteAddress, cfIp) => visitorKey({
    socket: { remoteAddress },
    headers: cfIp === undefined ? {} : { 'cf-connecting-ip': cfIp },
});

test('trusts the Cloudflare address only from this machine', () => {
    assert.equal(key('127.0.0.1', '203.0.113.5'), '203.0.113.5');
    assert.equal(key('::ffff:127.0.0.1', '203.0.113.5'), '203.0.113.5');
    assert.equal(key('::1', '203.0.113.5'), '203.0.113.5');
    assert.equal(key('198.51.100.7', '203.0.113.5'), '198.51.100.7');
    assert.equal(key('127.0.0.1', 'not-an-address'), '127.0.0.1');
    assert.equal(key('127.0.0.1'), '127.0.0.1');
});

test('counts an IPv6 network as one visitor', () => {
    assert.equal(key('::1', '2001:db8:1:2::1'), key('::1', '2001:db8:1:2:ffff::9'));
    assert.notEqual(key('::1', '2001:db8:1:2::1'), key('::1', '2001:db8:9:2::1'));
});

test('blocks one visitor after failures, not the others', async (t) => {
    const app = express();
    app.post('/login', createLimiter({ minutes: 15, max: 3, skipSuccessfulRequests: true }), (req, res) => {
        res.status(req.query.ok ? 200 : 401).json({});
    });
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await new Promise((resolve) => server.once('listening', resolve));
    const post = (ip, query = '') => fetch(`http://127.0.0.1:${server.address().port}/login${query}`, {
        method: 'POST',
        headers: { 'CF-Connecting-IP': ip },
    });

    for (let i = 0; i < 5; i += 1) assert.equal((await post('203.0.113.1', '?ok=1')).status, 200);
    for (let i = 0; i < 3; i += 1) assert.equal((await post('203.0.113.1')).status, 401);
    const blocked = await post('203.0.113.1');
    assert.equal(blocked.status, 429);
    assert.match((await blocked.json()).error, /Too many attempts\. Please wait 15 minutes/);
    assert.equal((await post('203.0.113.2')).status, 401);
});
