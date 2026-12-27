const mongoose = require('mongoose');
const Notice = require('../models/Notice');
const Log = require('../models/Logs');
const { MAX_TEXT_LENGTH, MAX_LINK_TEXT_LENGTH, readNoticeForm, getNoticeStatus, describeDays } = require('../modules/noticeFields');

const ORDER = { sortOrder: -1, _id: -1 };

const findNotice = (id) => (mongoose.isValidObjectId(id) ? Notice.findById(id) : null);

const writeLog = (req, action, notice, message) => Log.create({
    user: req.session.userId,
    action,
    entityType: 'Notice',
    entityId: notice._id,
    message,
    ip: req.ip,
});

exports.getNotices = async (req, res) => {
    try {
        const website = (process.env.MEMBER_URL || 'https://dedicatedparents.org').replace(/\/$/, '');
        const notices = (await Notice.find().sort(ORDER).lean()).map((notice, index, all) => ({
            ...notice,
            status: getNoticeStatus(notice),
            days: describeDays(notice),
            fullLink: notice.link?.startsWith('/') ? `${website}${notice.link}` : notice.link,
            isFirst: index === 0,
            isLast: index === all.length - 1,
        }));

        res.render('notices', {
            title: 'Notices',
            notices,
            maxTextLength: MAX_TEXT_LENGTH,
            maxLinkTextLength: MAX_LINK_TEXT_LENGTH,
            activeMenu: 'notices',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed || false,
        });
    } catch (error) {
        res.render('error', { title: 'Error', message: error.message });
    }
};

exports.createNotice = async (req, res) => {
    try {
        const { notice: fields, error } = readNoticeForm(req.body);
        if (error) return res.status(400).json({ error });

        // New notices go first.
        const first = await Notice.findOne().sort(ORDER).select('sortOrder').lean();
        const notice = await Notice.create({ ...fields, sortOrder: (first?.sortOrder || 0) + 1 });

        await writeLog(req, 'create', notice, `Created notice: ${notice.text}`);
        return res.status(201).json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

exports.updateNotice = async (req, res) => {
    try {
        const { notice: fields, error } = readNoticeForm(req.body);
        if (error) return res.status(400).json({ error });

        const notice = await findNotice(req.params.id);
        if (!notice) return res.status(404).json({ error: 'Notice not found' });
        notice.set(fields);
        await notice.save();

        await writeLog(req, 'update', notice, `Updated notice: ${notice.text}`);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

exports.moveNotice = async (req, res) => {
    try {
        const step = { up: -1, down: 1 }[req.body?.direction];
        const notices = await Notice.find().sort(ORDER).select('_id').lean();
        const from = notices.findIndex((notice) => String(notice._id) === req.params.id);
        if (from === -1) return res.status(404).json({ error: 'Notice not found' });
        const to = from + step;
        if (!step || !notices[to]) return res.status(400).json({ error: 'This notice cannot be moved further.' });

        [notices[from], notices[to]] = [notices[to], notices[from]];
        await Notice.bulkWrite(notices.map((notice, index) => ({
            updateOne: { filter: { _id: notice._id }, update: { sortOrder: notices.length - index } },
        })));
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

exports.deleteNotice = async (req, res) => {
    try {
        const notice = await findNotice(req.params.id);
        if (!notice) return res.status(404).json({ error: 'Notice not found' });
        await notice.deleteOne();

        await writeLog(req, 'delete', notice, `Deleted notice: ${notice.text}`);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
