const TeamMember = require('../models/TeamMember');
const mongoose = require('mongoose');
const Log = require('../models/Logs');
const { getUniqueSlug, toHtml, toWebLink, removeUploadedImage } = require('../modules/contentFields');

const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_NAME || 'miscellaneous';

const toTeamPhotoUrl = (member) => {
    const direct = member.imageUrl || '';
    if (direct) {
        return direct;
    }

    const legacyImage = member.image || '';
    if (!legacyImage) {
        return '';
    }

    if (legacyImage.startsWith('http://') || legacyImage.startsWith('https://')) {
        return legacyImage;
    }

    return `https://res.cloudinary.com/${cloudName}/image/upload/dedicatedparents/team-photos/${legacyImage}`;
};

// `title`, `detail` and the plain link fields are what the website shows. `name`, `bio` and
// `socialLinks` come from older admin saves and only fill in for a field that was never set.
const normalizeTeamMember = (member) => {
    const oldLinks = member.socialLinks || {};
    return {
        ...member,
        title: member.title ?? member.name ?? '',
        detail: toHtml(member.detail ?? member.bio),
        twitter: member.twitter ?? oldLinks.twitter ?? '',
        linkedin: member.linkedin ?? oldLinks.linkedin ?? '',
        facebook: member.facebook ?? oldLinks.facebook ?? '',
        imageUrl: toTeamPhotoUrl(member),
    };
};

const LINK_LABELS = { twitter: 'Twitter', linkedin: 'LinkedIn', facebook: 'Facebook' };

// Fields shared by create and update, in the form the website expects.
const readForm = (body) => {
    const fields = {
        title: String(body.title || '').trim(),
        role: String(body.role || '').trim(),
        detail: String(body.detail || ''),
        email: String(body.email || '').trim(),
    };
    if (!fields.title) return { error: 'Name is required' };
    for (const [key, label] of Object.entries(LINK_LABELS)) {
        fields[key] = toWebLink(body[key]);
        if (fields[key] === null) return { error: `${label} must be a full web address` };
    }
    return { fields };
};

exports.getTeam = async (req, res) => {
    try {
        const membersRaw = await TeamMember.find().sort({ sortOrder: -1, createdAt: -1, _id: -1 }).lean();
        const members = membersRaw.map(normalizeTeamMember).map((member, index) => ({
            ...member,
            displayIndex: index + 1,
        }));
        res.render('team', {
            title: 'Team',
            members,
            activeMenu: 'team',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed || false,
        });
    } catch (e) {
        res.render('error', { title: 'Error', message: e.message });
    }
};

exports.getMember = async (req, res) => {
    try {
        const memberRaw = await TeamMember.findById(req.params.id).lean();
        if (!memberRaw) {
            return res.status(404).render('error', { title: 'Not Found', message: 'Team member not found' });
        }

        const member = normalizeTeamMember(memberRaw);
        return res.render('team-view', {
            title: 'Team Member Details',
            member,
            activeMenu: 'team',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed || false,
        });
    } catch (e) {
        return res.render('error', { title: 'Error', message: e.message });
    }
};

exports.createMember = async (req, res) => {
    try {
        const { fields, error } = readForm(req.body);
        if (error) return res.status(400).json({ error });

        const last = await TeamMember.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
        const nextSortOrder = typeof last?.sortOrder === 'number' ? last.sortOrder + 1 : 1;

        const member = await TeamMember.create({
            ...fields,
            slug: await getUniqueSlug(TeamMember, fields.title, 'member'),
            imageUrl: req.body.imageUrl || '',
            imagePublicId: req.body.imagePublicId || '',
            sortOrder: Number(req.body.sortOrder) || nextSortOrder,
        });
        await Log.create({ user: req.session.userId, action: 'create', entityType: 'TeamMember', entityId: member._id, message: `Created team member: ${member.title}`, ip: req.ip });
        res.json({ success: true, member });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.reorderMembers = async (req, res) => {
    try {
        const orderedIds = Array.isArray(req.body.orderedIds) ? req.body.orderedIds : [];
        if (!orderedIds.length) {
            return res.status(400).json({ error: 'orderedIds is required' });
        }

        const uniqueValidIds = [...new Set(orderedIds)]
            .filter((id) => mongoose.Types.ObjectId.isValid(id));

        if (!uniqueValidIds.length) {
            return res.status(400).json({ error: 'No valid team ids provided for reorder' });
        }

        const total = uniqueValidIds.length;
        const operations = uniqueValidIds.map((id, index) => ({
            updateOne: {
                filter: { _id: id },
                update: { $set: { sortOrder: total - index } },
            },
        }));

        await TeamMember.bulkWrite(operations);
        await Log.create({ user: req.session.userId, action: 'reorder', entityType: 'TeamMember', message: 'Reordered team members', ip: req.ip });

        return res.json({ success: true });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
};

exports.updateMember = async (req, res) => {
    try {
        const existing = await TeamMember.findById(req.params.id).lean();
        if (!existing) {
            return res.status(404).json({ error: 'Team member not found' });
        }

        const { fields, error } = readForm(req.body);
        if (error) return res.status(400).json({ error });

        fields.sortOrder = Number(req.body.sortOrder) || 0;
        if (!existing.slug) fields.slug = await getUniqueSlug(TeamMember, fields.title, 'member');

        const newImageUrl = req.body.imageUrl;
        const photoChanged = Boolean(newImageUrl) && newImageUrl !== toTeamPhotoUrl(existing);
        if (photoChanged) {
            fields.imageUrl = newImageUrl;
            fields.imagePublicId = req.body.imagePublicId || '';
        }

        const member = await TeamMember.findByIdAndUpdate(req.params.id, fields, { new: true }).lean();
        if (photoChanged) {
            await removeUploadedImage(TeamMember, 'imageUrl', 'team', existing.imageUrl);
        }

        await Log.create({ user: req.session.userId, action: 'update', entityType: 'TeamMember', entityId: member._id, message: `Updated team member: ${fields.title}`, ip: req.ip });
        res.json({ success: true, member });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

exports.deleteMember = async (req, res) => {
    try {
        const member = await TeamMember.findById(req.params.id).lean();
        if (!member) {
            return res.status(404).json({ error: 'Team member not found' });
        }

        await TeamMember.findByIdAndDelete(req.params.id);
        await removeUploadedImage(TeamMember, 'imageUrl', 'team', member.imageUrl);
        await Log.create({ user: req.session.userId, action: 'delete', entityType: 'TeamMember', entityId: req.params.id, message: `Deleted team member`, ip: req.ip });
        return res.json({ success: true });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
};
