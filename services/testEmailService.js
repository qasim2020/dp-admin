const nodemailer = require('nodemailer');

const isEmail = (value) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(value);

const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Reads the form values. Returns { error } when something needed is missing.
function readTestEmailForm(body) {
    const text = (key) => String(body?.[key] ?? '').trim();
    const mail = {
        to: text('to'),
        host: text('emailHost'),
        port: Number(text('emailPort')),
        user: text('emailUser'),
        pass: text('emailPass'),
        secure: text('emailSecure') === 'true',
        fromName: text('emailFromName') || 'Dedicated Parents',
        fromAddress: text('emailFromAddress') || text('emailUser'),
    };
    if (!isEmail(mail.to)) return { error: 'Please enter a valid email address to send the test to.' };
    if (!mail.host || !mail.port || !mail.user || !mail.pass) {
        return { error: 'Please fill in the host, port, username and password first.' };
    }
    return { mail };
}

// Turns a mail server error into something the admin can act on.
function explainMailError(error) {
    const code = error?.code;
    if (code === 'EAUTH') return 'The mail server did not accept the username or password.';
    if (code === 'EDNS' || code === 'ENOTFOUND' || error?.syscall === 'getaddrinfo') {
        return 'The mail server was not found. Please check the host.';
    }
    if (code === 'EENVELOPE') return `The mail server refused the From address or the recipient. It said: ${error.response || error.message}`;
    if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ECONNREFUSED') {
        return 'Could not connect to the mail server. Please check the host and port.';
    }
    if (code === 'ESOCKET' || code === 'ETLS') {
        return 'Could not open a secure connection to the mail server. Please check the port and the SSL/TLS setting.';
    }
    return `The email could not be sent. The mail server said: ${error?.response || error?.message || 'unknown error'}`;
}

// Connects the same way as the invite and password reset emails do.
async function sendTestEmail(mail) {
    const secure = mail.port === 465 || mail.secure;
    const transporter = nodemailer.createTransport({
        host: mail.host,
        port: mail.port,
        secure,
        requireTLS: !secure,
        tls: { rejectUnauthorized: false },
        auth: { user: mail.user, pass: mail.pass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
    });
    await transporter.sendMail({
        from: { name: mail.fromName, address: mail.fromAddress },
        to: mail.to,
        subject: `Test email from ${mail.fromName}`,
        text: `Your email settings are working.\n\nThis test was sent from the Settings page of the ${mail.fromName} admin.`,
        html: `<p><strong>Your email settings are working.</strong></p><p>This test was sent from the Settings page of the ${escapeHtml(mail.fromName)} admin.</p>`,
    });
}

module.exports = { readTestEmailForm, explainMailError, sendTestEmail };
