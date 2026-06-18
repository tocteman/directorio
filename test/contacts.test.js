const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');
const { AVATAR_MAX_SIZE_BYTES } = require('../middleware/avatarUpload');

const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

function createTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-test-'));
  const dbPath = path.join(dir, 'contacts.db');
  const avatarUploadDir = path.join(dir, 'uploads', 'avatars');
  const app = createApp({ dbPath, avatarUploadDir });

  return {
    app,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

function multipartContact(requestBuilder, payload) {
  let builder = requestBuilder;

  for (const [key, value] of Object.entries(payload)) {
    builder = builder.field(key, value);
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

test('GET /contacts/:id/avatar renders deterministic initials when no photo exists', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send(personPayload({ first_name: 'Juan', last_name: 'Perez', identification_number: '1700102039' }));

    const firstResponse = await request(app).get('/contacts/1/avatar');
    const secondResponse = await request(app).get('/contacts/1/avatar');
    const firstSvg = firstResponse.text || firstResponse.body.toString('utf8');
    const secondSvg = secondResponse.text || secondResponse.body.toString('utf8');

    assert.equal(firstResponse.status, 200);
    assert.match(firstResponse.headers['content-type'], /image\/svg\+xml/);
    assert.match(firstSvg, /JP/);
    assert.match(firstSvg, /fill="#[0-9a-f]{6}"/i);
    assert.equal(firstSvg, secondSvg);
  } finally {
    close();
  }
});

test('POST /contacts stores an uploaded avatar photo on disk', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await multipartContact(
      request(app).post('/contacts'),
      personPayload()
    ).attach('avatar', tinyPng, {
      filename: 'avatar.png',
      contentType: 'image/png',
    });

    assert.equal(createResponse.status, 302);

    const avatarResponse = await request(app).get('/contacts/1/avatar');

    assert.equal(avatarResponse.status, 200);
    assert.match(avatarResponse.headers['content-type'], /image\/png/);
    assert.deepEqual(avatarResponse.body, tinyPng);
  } finally {
    close();
  }
});

test('POST /contacts rejects non-image avatar uploads', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await multipartContact(
      request(app).post('/contacts'),
      personPayload()
    ).attach('avatar', Buffer.from('not an image'), {
      filename: 'avatar.txt',
      contentType: 'text/plain',
    });

    assert.equal(response.status, 400);
    assert.match(response.text, /Solo se permiten imagenes PNG, JPG, WebP o GIF/);
  } finally {
    close();
  }
});

test('POST /contacts rejects files with a fake image content type', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await multipartContact(
      request(app).post('/contacts'),
      personPayload()
    ).attach('avatar', Buffer.from('not really a png'), {
      filename: 'avatar.png',
      contentType: 'image/png',
    });

    assert.equal(response.status, 400);
    assert.match(response.text, /El archivo subido no parece ser una imagen valida/);
  } finally {
    close();
  }
});

test('POST /contacts rejects avatar uploads larger than 1 MB', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await multipartContact(
      request(app).post('/contacts'),
      personPayload()
    ).attach('avatar', Buffer.alloc(AVATAR_MAX_SIZE_BYTES + 1), {
      filename: 'large.png',
      contentType: 'image/png',
    });

    assert.equal(response.status, 400);
    assert.match(response.text, /La foto debe pesar 1 MB o menos/);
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
