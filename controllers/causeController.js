const moment = require('moment');

const Cause = require('../models/Cause');
const Log = require('../models/Logs');
const { getUniqueSlug, toPercent, removeUploadedImage } = require('../modules/contentFields');

const toTagText = (tags) => (Array.isArray(tags) ? tags : String(tags || '').split(','))
    .map((tag) => String(tag).trim())
    .filter(Boolean)
    .join(', ');

// `summary`, `detail`, `raised` and `target` are what the website shows. `excerpt`, `content` and the
// number amounts come from older admin saves and only fill in for a field that was never set.
const normalizeCause = (cause) => ({
    ...cause,
    title: cause.title || cause.name || 'Untitled Cause',
    coverImageUrl: cause.coverImageUrl || cause.bannerImg || '',
    summary: cause.summary ?? cause.excerpt ?? cause.subtitle ?? '',
    detail: cause.detail ?? cause.content ?? '',
    raised: cause.raised ?? (cause.raisedAmount ? String(cause.raisedAmount) : ''),
    target: cause.target ?? (cause.goalAmount ? String(cause.goalAmount) : ''),
    tags: toTagText(cause.tags),
});

// Fields shared by create and update, in the form the website expects.
const readForm = (body) => ({
    title: String(body.title || '').trim(),
    summary: String(body.summary || '').trim(),
    detail: String(body.detail || ''),
    coverImageUrl: String(body.coverImageUrl || '').trim(),
    raised: String(body.raised ?? '').trim(),
    target: String(body.target ?? '').trim(),
    tags: toTagText(body.tags),
    isFeatured: String(body.isFeatured) === 'true',
});

exports.getCauses = async (req, res) => {
    try {
        const causesRaw = await Cause.find().sort({ createdAt: -1 }).lean();
        const causes = causesRaw.map(normalizeCause);
        res.render('causes', {
            title: 'Causes',
            causes,
            activeMenu: 'causes',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed || false,
        });
    } catch (e) {
        res.render('error', { title: 'Error', message: e.message });
    }
};

exports.getCause = async (req, res) => {
    try {
        const causeRaw = await Cause.findById(req.params.id).lean();
        const cause = causeRaw ? normalizeCause(causeRaw) : null;
        if (!cause) return res.render('error', { title: 'Not Found', message: 'Cause not found' });
        res.render('cause-view', {
            title: cause.title,
            cause,
            activeMenu: 'causes',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed || false,
        });
    } catch (e) {
        res.render('error', { title: 'Error', message: e.message });
    }
};

exports.createCause = async (req, res) => {
    try {
        const fields = readForm(req.body);
        if (!fields.title) return res.status(400).json({ error: 'Title is required' });

        const cause = await Cause.create({
            ...fields,
            slug: await getUniqueSlug(Cause, fields.title, 'cause'),
            percent: toPercent(fields.raised, fields.target),
            date: moment().format('DD/MM/YYYY'),
            author: req.session.name || 'Dedicated Parents',
        });
        await Log.create({ user: req.session.userId, action: 'create', entityType: 'Cause', entityId: cause._id, message: `Created cause: ${cause.title}`, ip: req.ip });
        res.json({ success: true, cause });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.updateCause = async (req, res) => {
    try {
        const fields = readForm(req.body);
        if (!fields.title) return res.status(400).json({ error: 'Title is required' });

        const existing = await Cause.findById(req.params.id).lean();
        if (!existing) return res.status(404).json({ error: 'Cause not found' });

        const previous = normalizeCause(existing);
        if (fields.raised !== previous.raised || fields.target !== previous.target || existing.percent === undefined) {
            fields.percent = toPercent(fields.raised, fields.target);
        }

        const cause = await Cause.findByIdAndUpdate(req.params.id, fields, { new: true }).lean();
        await removeUploadedImage(Cause, 'coverImageUrl', 'causes', existing.coverImageUrl);
        await Log.create({ user: req.session.userId, action: 'update', entityType: 'Cause', entityId: cause._id, message: `Updated cause: ${cause.title}`, ip: req.ip });
        res.json({ success: true, cause });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.deleteCause = async (req, res) => {
    try {
        const cause = await Cause.findByIdAndDelete(req.params.id).lean();
        if (!cause) return res.status(404).json({ error: 'Cause not found' });
        await removeUploadedImage(Cause, 'coverImageUrl', 'causes', cause.coverImageUrl);
        await Log.create({ user: req.session.userId, action: 'delete', entityType: 'Cause', entityId: req.params.id, message: `Deleted cause: ${cause.title}`, ip: req.ip });
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};
