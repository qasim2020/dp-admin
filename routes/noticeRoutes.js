const express = require('express');
const router = express.Router();
const requireLogin = require('../modules/authenticate');
const noticeController = require('../controllers/noticeController');

router.get('/notices', requireLogin, noticeController.getNotices);
router.post('/notices', requireLogin, noticeController.createNotice);
router.put('/notices/:id', requireLogin, noticeController.updateNotice);
router.post('/notices/:id/move', requireLogin, noticeController.moveNotice);
router.delete('/notices/:id', requireLogin, noticeController.deleteNotice);

module.exports = router;
