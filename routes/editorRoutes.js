const express = require('express');
const multer = require('multer');

const router = express.Router();
const requireLogin = require('../modules/authenticate');
const { uploadImageBuffer } = require('../modules/cloudinaryService');

const MAX_MB = 10;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_MB * 1024 * 1024 } }).single('image');

const receiveImage = (req, res, next) => upload(req, res, (error) => {
    if (!error) return next();
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    return res.status(400).json({ error: tooLarge ? `The image is larger than ${MAX_MB} MB.` : 'The image could not be read.' });
});

// Pictures inserted in the text of a blog, event, cause, team member or webinar.
router.post('/upload-editor-image', requireLogin, receiveImage, async (req, res) => {
    if (!req.file || !/^image\/(jpeg|png|gif|webp|bmp|tiff)$/.test(req.file.mimetype)) {
        return res.status(400).json({ error: 'Please choose an image file.' });
    }

    try {
        const result = await uploadImageBuffer(req.file.buffer, { folder: 'dp-admin/content' });
        // Never wider than the page needs, in the best format for the visitor's browser
        return res.json({ url: result.secure_url.replace('/upload/', '/upload/c_limit,w_1600,q_auto,f_auto/') });
    } catch (error) {
        console.error('Editor image upload failed:', error);
        return res.status(500).json({ error: 'The image could not be uploaded.' });
    }
});

module.exports = router;
