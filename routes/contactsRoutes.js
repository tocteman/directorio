const express = require('express');
const { formatAvatarUploadError } = require('../services/avatarFiles');

function captureAvatarUpload(avatarUpload) {
  return (req, res, next) => {
    avatarUpload.single('avatar')(req, res, error => {
      req.avatarUploadError = formatAvatarUploadError(error);
      next();
    });
  };
}

function createContactsRoutes(contactsController, avatarUpload) {
  const router = express.Router();
  const uploadAvatar = captureAvatarUpload(avatarUpload);

  router.get('/', contactsController.index);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', uploadAvatar, contactsController.create);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', uploadAvatar, contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
