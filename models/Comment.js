const mongoose = require('mongoose');

// The website writes and reads these fields, so keep their names and text values.
const CommentSchema = new mongoose.Schema(
    {
        name: { type: String },
        email: { type: String },
        comment: { type: String },
        slug: { type: String },
        // "none", or the id of the comment this one answers.
        replyTo: { type: String },
        // The text "true" or "false". The website shows only "true".
        approved: { type: String },
    },
    { collection: 'comments' }
);

module.exports = mongoose.model('Comment', CommentSchema);
