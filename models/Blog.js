const mongoose = require('mongoose');

const BlogSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        // The website reads these fields, so keep their names and types.
        subtitle: {
            type: String,
            trim: true,
        },
        post: {
            type: String,
        },
        bannerImg: {
            type: String,
            trim: true,
        },
        metaImg: {
            type: String,
            trim: true,
        },
        // Comma separated text.
        tags: {
            type: String,
            default: '',
        },
        // Shown as written, e.g. "31 Jul 2023".
        date: {
            type: String,
            trim: true,
        },
        author: {
            type: String,
            trim: true,
        },
        visibility: {
            type: String,
            enum: ['blog', 'page', 'draft'],
            default: 'blog',
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Blog', BlogSchema);
