const express = require('express');

function createContactsRoutes(contactsController, avatarUpload) {
  const router = express.Router();

  router.get('/', contactsController.index);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', avatarUpload, contactsController.create);
  router.get('/contacts/:id/avatar', contactsController.avatar);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', avatarUpload, contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
