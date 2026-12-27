const mongoose = require('mongoose');

// The website reads these fields for the banner on its homepage, so keep their names and types.
const NoticeSchema = new mongoose.Schema(
    {
        text: { type: String, required: true, trim: true },
        // A web address, or a page on the website such as "/event/summer-camp". Empty for no link.
        link: { type: String, default: '', trim: true },
        // The words that open the link. Empty shows "Click here".
        linkText: { type: String, default: '', trim: true },
        // Days as "2026-12-31", in Swedish time. Both days are included; empty means no limit.
        startDate: { type: String, default: '' },
        endDate: { type: String, default: '' },
        isActive: { type: Boolean, default: true },
        // Highest first.
        sortOrder: { type: Number, default: 0 },
    },
    { timestamps: true, collection: 'notices' }
);

module.exports = mongoose.model('Notice', NoticeSchema);
