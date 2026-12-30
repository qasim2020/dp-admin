const moment = require('moment');

const Blog = require('../models/Blog');
const { createLog } = require('../modules/logService');
const { deleteImageByUrl } = require('../modules/cloudinaryService');

const toSlug = (value) => {
    if (!value) return '';
    return value
        .toString()
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
};

const getUniqueSlug = async (base, excludeId = null) => {
    let slug = base || 'blog';
    let counter = 1;

    while (true) {
        const query = excludeId
            ? { slug, _id: { $ne: excludeId } }
            : { slug };
        const exists = await Blog.findOne(query).select('_id').lean();
        if (!exists) return slug;
        slug = `${base}-${counter}`;
        counter += 1;
    }
};

const normalizeTags = (value) => String(value || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .join(', ');

const DATE_FORMAT = 'D MMM YYYY';
const VISIBILITY_LABELS = { blog: 'Blog post', page: 'Page', draft: 'Draft' };

// The website menu, homepage or footer links to these pages by address.
const LINKED_PAGES = ['about-us', 'faqs', 'terms-and-policies', 'refund-policy', 'privacy-policy', 'education', 'help-and-support', 'volunteering'];
const isLinkedPage = (blog) => blog.visibility === 'page' && LINKED_PAGES.includes(blog.slug);

const toViewModel = (blog) => {
    const date = moment(blog.date, DATE_FORMAT);
    return {
        ...blog,
        tagList: String(blog.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean),
        dateValue: date.isValid() ? date.format('YYYY-MM-DD') : '',
        visibilityLabel: VISIBILITY_LABELS[blog.visibility] || 'Draft',
        isDraft: !['blog', 'page'].includes(blog.visibility),
        isLinkedPage: isLinkedPage(blog),
        websiteUrl: ['blog', 'page'].includes(blog.visibility)
            ? `${(process.env.MEMBER_URL || 'https://dedicatedparents.org').replace(/\/$/, '')}/${blog.visibility}/${blog.slug}`
            : '',
    };
};

// Fields shared by create and update, in the form the website expects.
const readForm = (body) => {
    const fields = {
        title: String(body.title || '').trim(),
        subtitle: String(body.subtitle || '').trim(),
        post: String(body.post || ''),
        bannerImg: String(body.bannerImg || '').trim(),
        metaImg: String(body.bannerImg || '').trim(),
        tags: normalizeTags(body.tags),
    };
    if (Object.hasOwn(VISIBILITY_LABELS, body.visibility)) fields.visibility = body.visibility;
    const date = moment(String(body.date || ''), 'YYYY-MM-DD', true);
    if (date.isValid()) fields.date = date.format(DATE_FORMAT);
    return fields;
};

// Only images uploaded for posts here are removed; older website images may be shared.
const removeUploadedImage = async (url) => {
    if (!url || !url.includes('/dp-admin/blogs/')) return;
    if (await Blog.exists({ $or: [{ bannerImg: url }, { metaImg: url }] })) return;
    try {
        await deleteImageByUrl(url);
    } catch (error) {
        console.error('Failed to delete old blog image:', error);
    }
};

exports.blogs = async (req, res) => {
    const blogsRaw = await Blog.find().sort({ _id: -1 }).lean();
    const blogs = blogsRaw.map(toViewModel);

    res.render('blogs', {
        blogs,
        activeMenu: 'blogs',
        userId: req.session.userId,
        userName: req.session.name,
        sidebarCollapsed: req.session.sidebarCollapsed ? req.session.sidebarCollapsed : false,
    });
};

exports.blogView = async (req, res) => {
    try {
        const { id } = req.params;
        const blogRaw = await Blog.findById(id).lean();
        const blog = blogRaw ? toViewModel(blogRaw) : null;

        if (!blog) {
            return res.status(404).render('error', {
                message: 'Blog not found',
                activeMenu: 'blogs',
                userId: req.session.userId,
                userName: req.session.name,
                sidebarCollapsed: req.session.sidebarCollapsed ? req.session.sidebarCollapsed : false,
            });
        }

        return res.render('blog-view', {
            blog,
            activeMenu: 'blogs',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed ? req.session.sidebarCollapsed : false,
        });
    } catch (error) {
        console.error('Error loading blog view:', error);
        return res.status(500).render('error', {
            message: 'Failed to load blog',
            activeMenu: 'blogs',
            userId: req.session.userId,
            userName: req.session.name,
            sidebarCollapsed: req.session.sidebarCollapsed ? req.session.sidebarCollapsed : false,
        });
    }
};

exports.createBlog = async (req, res) => {
    try {
        const fields = readForm(req.body);

        if (!fields.title) {
            return res.status(400).json({ error: 'Title is required' });
        }

        const slug = await getUniqueSlug(toSlug(req.body.slug || fields.title));

        const blog = await Blog.create({
            date: moment().format(DATE_FORMAT),
            author: req.session?.name || 'Dedicated Parents',
            ...fields,
            slug,
        });

        createLog({
            req,
            action: 'create',
            entityType: 'blog',
            entityId: blog._id,
            message: `Blog ${blog.title} created by ${req.session?.name || 'system'}`,
            metadata: { title: blog.title, createdBy: req.session?.name || 'system' },
        });

        return res.status(201).json({ message: 'Blog created successfully' });
    } catch (error) {
        console.error('Error creating blog:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateBlog = async (req, res) => {
    try {
        const { id } = req.params;
        const fields = readForm(req.body);

        if (!fields.title) {
            return res.status(400).json({ error: 'Title is required' });
        }

        const previous = await Blog.findById(id).lean();
        if (!previous) {
            return res.status(404).json({ error: 'Blog not found' });
        }

        const wantedSlug = toSlug(req.body.slug) || previous.slug;
        const visibility = fields.visibility || previous.visibility;
        if (isLinkedPage(previous) && (wantedSlug !== previous.slug || visibility !== 'page')) {
            return res.status(400).json({ error: 'The website links to this page, so its slug and type cannot be changed.' });
        }

        const slug = wantedSlug === previous.slug ? previous.slug : await getUniqueSlug(wantedSlug, id);
        const updated = await Blog.findByIdAndUpdate(id, { ...fields, slug }, { new: true }).lean();

        if (previous.bannerImg !== updated.bannerImg) {
            await removeUploadedImage(previous.bannerImg);
        }

        createLog({
            req,
            action: 'update',
            entityType: 'blog',
            entityId: updated._id,
            message: `Blog ${updated.title} updated by ${req.session?.name || 'system'}`,
            metadata: { title: updated.title, updatedBy: req.session?.name || 'system' },
        });

        return res.json({ message: 'Blog updated successfully' });
    } catch (error) {
        console.error('Error updating blog:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

exports.deleteBlog = async (req, res) => {
    try {
        const { id } = req.params;

        const blog = await Blog.findById(id).lean();
        if (!blog) {
            return res.status(404).json({ error: 'Blog not found' });
        }
        if (isLinkedPage(blog)) {
            return res.status(400).json({ error: 'The website links to this page, so it cannot be deleted.' });
        }

        await Blog.deleteOne({ _id: id });
        await removeUploadedImage(blog.bannerImg);

        createLog({
            req,
            action: 'delete',
            entityType: 'blog',
            entityId: id,
            message: `Blog ${blog.title} deleted by ${req.session?.name || 'system'}`,
            metadata: { title: blog.title, deletedBy: req.session?.name || 'system' },
        });

        return res.json({ message: 'Blog deleted successfully' });
    } catch (error) {
        console.error('Error deleting blog:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
