const mongoose = require('mongoose');

// The website reads these fields, so keep their names and types.
const TeamMemberSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        slug: { type: String, required: true, trim: true },
        role: { type: String, trim: true },
        // HTML from the editor; older records hold plain text.
        detail: { type: String },
        // Full address. Older records have only `image`, a file name.
        imageUrl: { type: String, trim: true },
        imagePublicId: { type: String, trim: true },
        twitter: { type: String, trim: true },
        linkedin: { type: String, trim: true },
        facebook: { type: String, trim: true },
        // Used in the admin only.
        email: { type: String, trim: true },
        sortOrder: { type: Number, default: 0 },
    },
    { timestamps: true, collection: 'team' }
);

module.exports = mongoose.model('TeamMember', TeamMemberSchema);
