const mongoose = require('mongoose');

// The website reads these fields, so keep their names and types.
const CauseSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        slug: { type: String, required: true, unique: true, trim: true },
        summary: { type: String, trim: true },
        detail: { type: String },
        coverImageUrl: { type: String, trim: true },
        // Free text with the unit, e.g. "2000 Families".
        target: { type: String, trim: true },
        raised: { type: String, trim: true },
        // Progress bar width, worked out from raised and target.
        percent: { type: String },
        // Comma separated text.
        tags: { type: String },
        // Shown as written, e.g. "17/07/2023".
        date: { type: String, trim: true },
        author: { type: String, trim: true },
        isFeatured: { type: Boolean, default: false },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Cause', CauseSchema);
