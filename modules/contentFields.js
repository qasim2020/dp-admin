const { deleteImageByUrl } = require('./cloudinaryService');

const toSlug = (value) => String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const getUniqueSlug = async (Model, text, fallback) => {
    const base = toSlug(text) || fallback;
    let slug = base;
    for (let counter = 1; await Model.exists({ slug }); counter += 1) {
        slug = `${base}-${counter}`;
    }
    return slug;
};

// Older texts are plain, with blank lines between paragraphs. The editor and the website need HTML.
const toHtml = (text) => {
    const value = String(text || '').trim();
    if (!value || /<\/?[a-z][^>]*>/i.test(value)) return value;
    return value
        .split(/\n\s*\n/)
        .map((paragraph) => `<p>${paragraph.trim().replace(/\n/g, '<br>')}</p>`)
        .join('');
};

// First number in a text such as "2000 Families", "10 000 kr" or "1,500".
const firstNumber = (text) => {
    const match = String(text ?? '').match(/\d[\d\s.,]*/);
    if (!match) return null;
    const digits = match[0]
        .replace(/\s/g, '')
        .replace(/[.,]+$/, '')
        .replace(/[.,](?=\d{3}(?!\d))/g, '')
        .replace(',', '.');
    const number = Number(digits);
    return Number.isFinite(number) ? number : null;
};

// Progress as text, e.g. "40", or empty when the two texts do not give one.
const toPercent = (raised, target) => {
    const done = firstNumber(raised);
    const goal = firstNumber(target);
    if (done === null || !goal) return '';
    return String(Math.min(100, Math.round((done / goal) * 100)));
};

// Makes a link the website can use. Returns null when the text is not a web address.
const toWebLink = (value) => {
    const text = String(value || '').trim();
    if (!text) return '';
    const link = /^https?:\/\//i.test(text) ? text : `https://${text}`;
    return /^https?:\/\/[^\s/@:]+\.[^\s/@:]+([/?#]\S*)?$/i.test(link) ? link : null;
};

// Call after the record is saved. Only images uploaded from the given admin folder are removed;
// older website images may be shared.
const removeUploadedImage = async (Model, field, folder, url) => {
    if (!url || !url.includes(`/dp-admin/${folder}/`)) return;
    try {
        if (await Model.exists({ [field]: url })) return;
        await deleteImageByUrl(url);
    } catch (error) {
        console.error(`Failed to delete old ${folder} image:`, error);
    }
};

module.exports = { getUniqueSlug, toSlug, toHtml, toPercent, toWebLink, removeUploadedImage };
