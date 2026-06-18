const express = require('express');
const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
});

function createContactsRoutes(contactsController) {
  const router = express.Router();

  router.get('/', contactsController.index);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/import', contactsController.importNew);
  router.post('/contacts/import', upload.single('contacts_file'), contactsController.importCreate);
  router.get('/contacts/search', contactsController.search);
  router.post('/contacts', contactsController.create);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
