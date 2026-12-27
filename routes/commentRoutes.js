const express = require('express');
const router = express.Router();
const requireLogin = require('../modules/authenticate');
const commentController = require('../controllers/commentController');

router.get('/comments', requireLogin, commentController.getComments);
router.post('/comments/:id/approve', requireLogin, commentController.approveComment);
router.post('/comments/:id/hide', requireLogin, commentController.hideComment);
router.delete('/comments/:id', requireLogin, commentController.deleteComment);

module.exports = router;
