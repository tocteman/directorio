const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');

function createTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-test-'));
  const dbPath = path.join(dir, 'contacts.db');
  const avatarsDir = path.join(dir, 'uploads', 'avatars');
  const app = createApp({ dbPath, avatarsDir });

  return {
    app,
    avatarsDir,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

const pngAvatar = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);
const jpegAvatar = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

function withMultipartFields(builder, fields) {
  for (const [key, value] of Object.entries(fields)) {
    builder.field(key, value);
  }

  return builder;
}

function personPayload(overrides = {}) {
  return {
    contact_type: 'person',
    first_name: 'Ada',
    last_name: 'Lovelace',
    identification_number: '1712345675',
    phone: '123',
    email: 'ada@example.com',
    ...overrides,
  };
}

function companyPayload(overrides = {}) {
  return {
    contact_type: 'company',
    business_name: 'Acme Ecuador',
    identification_number: '1790085783001',
    phone: '456',
    email: 'contacto@acme.example',
    ...overrides,
  };
}

test('GET / renders the contacts index with contact type and identification columns', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/');

    assert.equal(response.status, 200);
    assert.match(response.text, /Directorio/);
    assert.match(response.text, /Tipo/);
    assert.match(response.text, /Identificación/);
  } finally {
    close();
  }
});

test('POST /contacts creates a person and shows the type in the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload());

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Persona/);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.match(indexResponse.text, /1712345675/);
  } finally {
    close();
  }
});

test('POST /contacts creates a company and shows the type in the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(companyPayload());

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Empresa/);
    assert.match(indexResponse.text, /Acme Ecuador/);
    assert.match(indexResponse.text, /1790085783001/);
  } finally {
    close();
  }
});

test('POST /contacts rejects an invalid identification number', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ identification_number: '1712345670' }));

    assert.equal(createResponse.status, 400);
    assert.match(createResponse.text, /El número de identificación no es válido/);

    const indexResponse = await request(app).get('/');

    assert.doesNotMatch(indexResponse.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('GET /contacts/:id renders an existing contact with identification data', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Grace', last_name: 'Hopper', identification_number: '1700102039' }));

    const response = await request(app).get('/contacts/1');

    assert.equal(response.status, 200);
    assert.match(response.text, /Grace Hopper/);
    assert.match(response.text, /Persona/);
    assert.match(response.text, /1700102039/);
    assert.match(response.text, /Grace/);
    assert.match(response.text, /Hopper/);
  } finally {
    close();
  }
});

test('GET /contacts/:id/edit renders the edit form', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Katherine', last_name: 'Johnson', identification_number: '1804455663' }));

    const response = await request(app).get('/contacts/1/edit');

    assert.equal(response.status, 200);
    assert.match(response.text, /Editar contacto/);
    assert.match(response.text, /Katherine/);
    assert.match(response.text, /Johnson/);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit updates a contact and redirects to detail', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Old', last_name: 'Name' }));

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send(companyPayload({ business_name: 'Nueva Empresa', identification_number: '1760001040001' }));

    assert.equal(updateResponse.status, 302);
    assert.equal(updateResponse.headers.location, '/contacts/1');

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /Empresa/);
    assert.match(detailResponse.text, /Nueva Empresa/);
    assert.match(detailResponse.text, /1760001040001/);
  } finally {
    close();
  }
});

test('GET /contacts/:id returns 404 for a missing contact', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/contacts/999');

    assert.equal(response.status, 404);
    assert.match(response.text, /Contacto no encontrado/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= returns matching contacts', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(personPayload());
    await request(app).post('/contacts').type('form').send(companyPayload());

    const response = await request(app).get('/contacts/search?q=ada');

    assert.equal(response.status, 200);
    assert.match(response.text, /Ada Lovelace/);
    assert.doesNotMatch(response.text, /Acme Ecuador/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= finds contacts by identification number', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(personPayload());
    await request(app).post('/contacts').type('form').send(companyPayload());

    const response = await request(app).get('/contacts/search?q=1790085783001');

    assert.equal(response.status, 200);
    assert.match(response.text, /Acme Ecuador/);
    assert.doesNotMatch(response.text, /Ada Lovelace/);
  } finally {
    close();
  }
});

test('GET /contacts/search with an empty query returns all contacts', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app).post('/contacts').type('form').send(personPayload());
    await request(app).post('/contacts').type('form').send(companyPayload());

    const response = await request(app).get('/contacts/search?q=');

    assert.equal(response.status, 200);
    assert.match(response.text, /Ada Lovelace/);
    assert.match(response.text, /Acme Ecuador/);
  } finally {
    close();
  }
});

test('GET / renders deterministic initials and color for generated avatars', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({
        first_name: 'Juan',
        last_name: 'Perez',
      }));

    const firstResponse = await request(app).get('/');
    const secondResponse = await request(app).get('/');
    const detailResponse = await request(app).get('/contacts/1');
    const colorPattern = /data-avatar-color="([^"]+)"/;
    const firstColor = firstResponse.text.match(colorPattern)[1];
    const secondColor = secondResponse.text.match(colorPattern)[1];

    assert.equal(firstResponse.status, 200);
    assert.equal(secondResponse.status, 200);
    assert.equal(detailResponse.status, 200);
    assert.equal(firstColor, secondColor);
    assert.match(firstResponse.text, /data-avatar-initials="JPZ"/);
    assert.match(detailResponse.text, /data-avatar-initials="JPZ"/);
  } finally {
    close();
  }
});

test('POST /contacts stores an uploaded avatar and renders it in list and detail', async () => {
  const { app, avatarsDir, close } = createTestApp();

  try {
    const createResponse = await withMultipartFields(
      request(app).post('/contacts'),
      personPayload(),
    ).attach('avatar', pngAvatar, {
      filename: 'avatar.png',
      contentType: 'image/png',
    });

    assert.equal(createResponse.status, 302);

    const contact = app.locals.db
      .prepare('SELECT avatar_filename, avatar_mime_type FROM contacts WHERE id = 1')
      .get();

    assert.match(contact.avatar_filename, /\.png$/);
    assert.equal(contact.avatar_mime_type, 'image/png');
    assert.equal(fs.existsSync(path.join(avatarsDir, contact.avatar_filename)), true);

    const indexResponse = await request(app).get('/');
    const detailResponse = await request(app).get('/contacts/1');

    assert.match(indexResponse.text, new RegExp(`/uploads/avatars/${contact.avatar_filename}`));
    assert.match(detailResponse.text, new RegExp(`/uploads/avatars/${contact.avatar_filename}`));
  } finally {
    close();
  }
});

test('POST /contacts rejects non-image avatar uploads', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await withMultipartFields(
      request(app).post('/contacts'),
      personPayload(),
    ).attach('avatar', Buffer.from('not an image'), {
      filename: 'avatar.txt',
      contentType: 'text/plain',
    });
    const count = app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get().total;

    assert.equal(response.status, 400);
    assert.match(response.text, /Solo se permiten imagenes JPG, PNG o WebP/);
    assert.equal(count, 0);
  } finally {
    close();
  }
});

test('POST /contacts rejects avatars bigger than 5 MB', async () => {
  const { app, close } = createTestApp();
  const oversizedAvatar = Buffer.alloc(5 * 1024 * 1024 + 1, 0xff);

  try {
    const response = await withMultipartFields(
      request(app).post('/contacts'),
      personPayload(),
    ).attach('avatar', oversizedAvatar, {
      filename: 'avatar.jpg',
      contentType: 'image/jpeg',
    });
    const count = app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get().total;

    assert.equal(response.status, 400);
    assert.match(response.text, /La imagen debe pesar 5 MB o menos/);
    assert.equal(count, 0);
  } finally {
    close();
  }
});

test('POST /contacts rejects files with invalid image bytes', async () => {
  const { app, avatarsDir, close } = createTestApp();

  try {
    const response = await withMultipartFields(
      request(app).post('/contacts'),
      personPayload(),
    ).attach('avatar', Buffer.from('fake png'), {
      filename: 'avatar.png',
      contentType: 'image/png',
    });
    const count = app.locals.db.prepare('SELECT COUNT(*) AS total FROM contacts').get().total;
    const storedFiles = fs.readdirSync(avatarsDir);

    assert.equal(response.status, 400);
    assert.match(response.text, /no parece ser una imagen valida/);
    assert.equal(count, 0);
    assert.deepEqual(storedFiles, []);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit replaces an uploaded avatar and removes the old file', async () => {
  const { app, avatarsDir, close } = createTestApp();

  try {
    await withMultipartFields(
      request(app).post('/contacts'),
      personPayload(),
    ).attach('avatar', pngAvatar, {
      filename: 'avatar.png',
      contentType: 'image/png',
    });

    const oldAvatar = app.locals.db
      .prepare('SELECT avatar_filename FROM contacts WHERE id = 1')
      .get().avatar_filename;

    const updateResponse = await withMultipartFields(
      request(app).post('/contacts/1/edit'),
      personPayload({ first_name: 'Ada', last_name: 'Byron' }),
    ).attach('avatar', jpegAvatar, {
      filename: 'avatar.jpg',
      contentType: 'image/jpeg',
    });

    const updatedContact = app.locals.db
      .prepare('SELECT avatar_filename, avatar_mime_type FROM contacts WHERE id = 1')
      .get();

    assert.equal(updateResponse.status, 302);
    assert.notEqual(updatedContact.avatar_filename, oldAvatar);
    assert.equal(updatedContact.avatar_mime_type, 'image/jpeg');
    assert.equal(fs.existsSync(path.join(avatarsDir, oldAvatar)), false);
    assert.equal(fs.existsSync(path.join(avatarsDir, updatedContact.avatar_filename)), true);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit removes an avatar and falls back to initials', async () => {
  const { app, avatarsDir, close } = createTestApp();

  try {
    await withMultipartFields(
      request(app).post('/contacts'),
      personPayload(),
    ).attach('avatar', pngAvatar, {
      filename: 'avatar.png',
      contentType: 'image/png',
    });

    const oldAvatar = app.locals.db
      .prepare('SELECT avatar_filename FROM contacts WHERE id = 1')
      .get().avatar_filename;

    const updateResponse = await withMultipartFields(
      request(app).post('/contacts/1/edit'),
      personPayload({ last_name: 'Byron' }),
    ).field('remove_avatar', '1');
    const updatedContact = app.locals.db
      .prepare('SELECT avatar_filename, avatar_mime_type FROM contacts WHERE id = 1')
      .get();
    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(updateResponse.status, 302);
    assert.equal(updatedContact.avatar_filename, null);
    assert.equal(updatedContact.avatar_mime_type, null);
    assert.equal(fs.existsSync(path.join(avatarsDir, oldAvatar)), false);
    assert.match(detailResponse.text, /data-avatar-initials="ABN"/);
    assert.doesNotMatch(detailResponse.text, /class="avatar__image"/);
  } finally {
    close();
  }
});
