const net = require('net');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const MINUTE = 60 * 1000;

function isLoopback(address) {
    return address === '::1' || /^(::ffff:)?127\./i.test(address);
}

// The admin is behind a Cloudflare tunnel on this machine, so every visitor connects from
// loopback and Cloudflare names the real one in CF-Connecting-IP. Anyone connecting another
// way could write that header themselves, so then only the socket address counts.
// IPv6 visitors are counted per network, because one visitor can use many addresses.
function visitorKey(req) {
    const address = req.socket?.remoteAddress || '';
    const header = String(req.headers['cf-connecting-ip'] || '').trim();
    return ipKeyGenerator(isLoopback(address) && net.isIP(header) ? header : address);
}

function createLimiter({ minutes, max, ...options }) {
    return rateLimit({
        windowMs: minutes * MINUTE,
        limit: max,
        keyGenerator: visitorKey,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (req, res) => {
            const wait = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / MINUTE));
            res.status(429).json({
                error: `Too many attempts. Please wait ${wait} minute${wait === 1 ? '' : 's'} and try again.`,
            });
        },
        ...options,
    });
}

module.exports = { visitorKey, createLimiter };
