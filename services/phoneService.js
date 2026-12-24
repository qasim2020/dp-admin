const PHONE_ERROR = 'Enter a valid phone number. Include the country code if it is not Swedish, e.g. +44 7911 123456.';

// Returns the number in international format (+46701234567), or '' if it is not valid.
// Numbers starting with a single 0 are treated as Swedish.
function normalizePhone(phone) {
    const raw = String(phone || '').trim();
    if (!/^\+?[\d\s().\/-]+$/.test(raw)) return '';

    let value = raw.replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
    if (value.startsWith('00')) value = `+${value.slice(2)}`;
    else if (value.startsWith('0')) value = `+46${value.slice(1)}`;

    // People often keep the leading 0 after the Swedish country code.
    value = value.replace(/^\+460/, '+46');

    return /^\+[1-9]\d{7,14}$/.test(value) ? value : '';
}

// Swedish mobile numbers are grouped for reading: +46 70 123 45 67.
function formatPhone(phone) {
    return String(phone || '').replace(/^\+46(7\d)(\d{3})(\d{2})(\d{2})$/, '+46 $1 $2 $3 $4');
}

module.exports = { normalizePhone, formatPhone, PHONE_ERROR };
