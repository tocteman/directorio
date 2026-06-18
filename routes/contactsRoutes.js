const express = require('express');
const multer = require('multer');

const { MAX_AVATAR_SIZE_BYTES } = require('../validators/avatarUpload');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_SIZE_BYTES,
  },
});

function uploadAvatar(req, res, next) {
  upload.single('avatar')(req, res, (error) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      req.avatarUploadError = 'La imagen debe pesar maximo 10 MB.';
      return next();
    }

    if (error) {
      return next(error);
    }

    return next();
  });
}

function createContactsRoutes(contactsController) {
  const router = express.Router();

  router.get('/', contactsController.index);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', uploadAvatar, contactsController.create);
  router.get('/contacts/:id/avatar', contactsController.avatar);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', uploadAvatar, contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
