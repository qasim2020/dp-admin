const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Blog = require('../models/Blog');
const Cause = require('../models/Cause');
const Event = require('../models/Event');
const Log = require('../models/Logs');

const APPROVED = 'true';
const WAITING = 'false';
const NO_PARENT = 'none';

const text = (value) => String(value ?? '').trim();
const isReply = (comment) => ![NO_PARENT, ''].includes(text(comment.replyTo));

// Finds the page each comment is on. A slug alone does not say what kind of page it is.
async function findPages(slugs) {
    const website = (process.env.MEMBER_URL || 'https://dedicatedparents.org').replace(/\/$/, '');
    const bySlug = { slug: { $in: slugs } };
    const [blogs, causes, events] = await Promise.all([
        Blog.find(bySlug).select('title slug visibility').lean(),
        Cause.find(bySlug).select('title slug').lean(),
        Event.find(bySlug).select('title slug').lean(),
    ]);

    const pages = new Map();
    const add = (doc, kind, path) => pages.set(doc.slug, {
        title: doc.title,
        kind,
        url: path ? `${website}/${path}/${encodeURIComponent(doc.slug)}` : '',
        // Only blog posts and pages have a comment section on the website.
        showsComments: path === 'blog' || path === 'page',
    });
    // Blogs last: when a slug is used twice, the one with a comment section wins.
    events.forEach((event) => add(event, 'Event', 'event'));
    causes.forEach((cause) => add(cause, 'Cause', 'cause'));
    blogs.forEach((blog) => {
        if (blog.visibility === 'blog') add(blog, 'Blog post', 'blog');
        else if (blog.visibility === 'page') add(blog, 'Page', 'page');
        else if (!pages.has(blog.slug)) add(blog, 'Draft', '');
    });
    return pages;
}

// Ids of every reply below a comment, including replies to replies.
async function findReplyIds(id) {
    const found = new Set([String(id)]);
    let parents = [...found];
    while (parents.length) {
        const replies = await Comment.find({ replyTo: { $in: parents } }).select('_id').lean();
        parents = replies.map((reply) => String(reply._id)).filter((replyId) => !found.has(replyId));
        parents.forEach((replyId) => found.add(replyId));
    }
    found.delete(String(id));
    return [...found];
}

// Why the website does not show a comment even when it is approved. Empty when it does.
function hiddenReason({ page, parent, reply }) {
    if (!page) return 'The website cannot show this comment because its page was not found.';
    if (!page.showsComments) return `The website does not show comments on this ${page.kind.toLowerCase()}.`;
    if (!reply) return '';
    if (!parent) return 'The comment it answers was deleted, so the website cannot show it.';
    if (isReply(parent)) return 'It answers another reply, and the website shows only one level of replies.';
    if (parent.approved !== APPROVED) return 'The website shows it only when the comment it answers is approved too.';
    return '';
}

function writeLog(req, action, comment, message) {
    return Log.create({
        user: req.session.userId,
        action,
        entityType: 'Comment',
        entityId: comment._id,
        message,
        ip: req.ip,
    });
}

const describe = (comment) => `comment by ${text(comment.name) || 'unknown'}`;

exports.getComments = async (req, res) => {
    try {
        const comments = await Comment.find().sort({ _id: -1 }).lean();
        const byId = new Map(comments.map((comment) => [String(comment._id), comment]));
        const slugs = [...new Set(comments.map((comment) => text(comment.slug)).filter(Boolean))];
        const pages = await findPages(slugs);

        const childIds = new Map();
        comments.filter(isReply).forEach((comment) => {
            const parentId = text(comment.replyTo);
            childIds.set(parentId, [...(childIds.get(parentId) || []), String(comment._id)]);
        });
        const countReplies = (id) => {
            const seen = new Set([id]);
            // A Set also visits the items added to it while looping.
            seen.forEach((parentId) => (childIds.get(parentId) || []).forEach((childId) => seen.add(childId)));
            return seen.size - 1;
        };

        const rows = comments.map((comment) => {
            const id = String(comment._id);
            const reply = isReply(comment);
            const parent = reply ? byId.get(text(comment.replyTo)) : null;
            const page = pages.get(text(comment.slug));
            return {
                id,
                name: text(comment.name) || 'No name',
                email: text(comment.email),
                comment: text(comment.comment),
                date: comment.createdAt || comment._id.getTimestamp(),
                isApproved: comment.approved === APPROVED,
                slug: text(comment.slug),
                page,
                isReply: reply,
                parent: parent && { name: text(parent.name) || 'No name', comment: text(parent.comment) },
                replyCount: countReplies(id),
                hiddenReason: hiddenReason({ page, parent, reply }),
            };
        });
        const waiting = rows.filter((row) => !row.isApproved);
        const approved = rows.filter((row) => row.isApproved);

        res.render('comments', {
            title: 'Comments',
            groups: [
                { title: 'Waiting for approval', comments: waiting, empty: 'No comments are waiting.' },
                { title: 'Approved', comments: approved, empty: 'No approved comments yet.' },
            ],
            hasComments: rows.length > 0,
            activeMenu: 'comments',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed || false,
        });
    } catch (error) {
        res.render('error', { title: 'Error', message: error.message });
    }
};

exports.approveComment = async (req, res) => {
    try {
        const comment = mongoose.isValidObjectId(req.params.id) && await Comment.findById(req.params.id);
        if (!comment) return res.status(404).json({ error: 'Comment not found' });
        if (comment.approved === APPROVED) return res.json({ success: true });

        comment.approved = APPROVED;
        // The website finds top comments by the text "none", and old comments do not have it.
        if (!text(comment.replyTo)) comment.replyTo = NO_PARENT;
        await comment.save();

        await writeLog(req, 'update', comment, `Approved ${describe(comment)}`);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

exports.hideComment = async (req, res) => {
    try {
        const comment = mongoose.isValidObjectId(req.params.id) && await Comment.findById(req.params.id);
        if (!comment) return res.status(404).json({ error: 'Comment not found' });
        if (comment.approved === WAITING) return res.json({ success: true });

        comment.approved = WAITING;
        await comment.save();

        await writeLog(req, 'update', comment, `Hid ${describe(comment)}`);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};

// Deletes the replies too: the website cannot show a reply without the comment it answers.
exports.deleteComment = async (req, res) => {
    try {
        const comment = mongoose.isValidObjectId(req.params.id) && await Comment.findById(req.params.id).lean();
        if (!comment) return res.status(404).json({ error: 'Comment not found' });

        const replyIds = await findReplyIds(comment._id);
        // The confirmation named a number of replies, so never delete more than that.
        if (replyIds.length !== Number(req.body?.replyCount || 0)) {
            return res.status(409).json({ error: 'The replies to this comment have changed. Reload the page and try again.' });
        }
        await Comment.deleteMany({ _id: { $in: [comment._id, ...replyIds] } });

        const replies = replyIds.length ? ` and ${replyIds.length} ${replyIds.length === 1 ? 'reply' : 'replies'}` : '';
        await writeLog(req, 'delete', comment, `Deleted ${describe(comment)}${replies}`);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
};
