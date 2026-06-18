const path = require('path');
const express = require('express');
const { engine } = require('express-handlebars');

const { createConnection } = require('./db/connection');
const { migrate } = require('./db/migrate');
const { avatarColor, avatarInitials } = require('./helpers/avatar');
const { createAvatarUpload } = require('./middleware/avatarUpload');
const createContactsRepository = require('./repositories/contactsRepository');
const createContactsController = require('./controllers/contactsController');
const createContactsRoutes = require('./routes/contactsRoutes');

function createApp(options = {}) {
  const db = options.db || createConnection(options.dbPath);
  migrate(db);
  const avatarUploadDir = options.avatarUploadDir || path.join(__dirname, 'uploads', 'avatars');

  const app = express();
  const contactsRepository = createContactsRepository(db);
  const contactsController = createContactsController({
    avatarUploadDir,
    contactsRepository,
  });
  const avatarUpload = createAvatarUpload(avatarUploadDir);

  app.engine('handlebars', engine({
    defaultLayout: 'main',
    helpers: {
      avatarColor,
      avatarInitials,
      defaultValue(value) {
        return value || '—';
      },
      formatDate(value) {
        return value ? String(value).slice(0, 10) : '—';
      },
      contactTypeLabel(value) {
        return value === 'company' ? 'Empresa' : 'Persona';
      },
    },
  }));
  app.set('view engine', 'handlebars');
  app.set('views', path.join(__dirname, 'views'));

  app.use(express.urlencoded({ extended: false }));
  app.use('/', createContactsRoutes(contactsController, avatarUpload));

  app.use((req, res) => {
    res.status(404).render('error', {
      title: 'Página no encontrada',
      message: 'La página solicitada no existe.',
    });
  });

  app.locals.db = db;
  app.locals.avatarUploadDir = avatarUploadDir;

  return app;
}

module.exports = { createApp };
