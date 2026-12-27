const moment = require('moment');
const { toWebLink } = require('./contentFields');

const MAX_TEXT_LENGTH = 200;
const MAX_LINK_TEXT_LENGTH = 40;

// The day in Sweden, e.g. "2026-12-31". The website uses the same time zone.
const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(now);

// Pages on the website are kept as "/event/...", other links as full web addresses.
// Returns null when the text is neither.
const toNoticeLink = (value) => {
    const text = String(value || '').trim();
    if (/^\/(?![/\\])\S*$/.test(text)) return text;
    return toWebLink(text);
};

const isDay = (value) => value === '' || (/^\d{4}-\d{2}-\d{2}$/.test(value) && moment(value, 'YYYY-MM-DD', true).isValid());

const readNoticeForm = (body) => {
    const notice = {
        text: String(body?.text || '').replace(/\s+/g, ' ').trim(),
        link: toNoticeLink(body?.link),
        linkText: String(body?.linkText || '').replace(/\s+/g, ' ').trim(),
        startDate: String(body?.startDate || '').trim(),
        endDate: String(body?.endDate || '').trim(),
        isActive: String(body?.isActive) === 'true',
    };
    if (!notice.text) return { error: 'Please write the notice text.' };
    if (notice.text.length > MAX_TEXT_LENGTH) return { error: `Please keep the text to ${MAX_TEXT_LENGTH} characters.` };
    if (notice.link === null) return { error: 'The link must be a web address, or a page on the website such as /contact-us.' };
    if (notice.linkText.length > MAX_LINK_TEXT_LENGTH) return { error: `Please keep the link text to ${MAX_LINK_TEXT_LENGTH} characters.` };
    if (!isDay(notice.startDate) || !isDay(notice.endDate)) return { error: 'Please enter valid dates.' };
    if (notice.startDate && notice.endDate && notice.endDate < notice.startDate) {
        return { error: 'The last day cannot be before the first day.' };
    }
    return { notice };
};

const getNoticeStatus = (notice, day = today()) => {
    if (!notice.isActive) return { key: 'off', label: 'Off' };
    if (notice.endDate && notice.endDate < day) return { key: 'ended', label: 'Ended' };
    if (notice.startDate && notice.startDate > day) return { key: 'scheduled', label: 'Scheduled' };
    return { key: 'showing', label: 'Showing' };
};

const describeDays = ({ startDate, endDate }) => {
    const format = (day) => moment(day, 'YYYY-MM-DD').format('D MMM YYYY');
    if (startDate && endDate) return startDate === endDate ? format(startDate) : `${format(startDate)} – ${format(endDate)}`;
    if (startDate) return `From ${format(startDate)}`;
    if (endDate) return `Until ${format(endDate)}`;
    return 'No end date';
};

module.exports = { MAX_TEXT_LENGTH, MAX_LINK_TEXT_LENGTH, today, readNoticeForm, getNoticeStatus, describeDays };
