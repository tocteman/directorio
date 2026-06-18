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
  const app = createApp({ dbPath });

  return {
    app,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

const CEDULA_VALIDA    = '1712345675';
const RUC_VALIDO       = '1790085783001';
const CEDULA_INVALIDA  = '1712345670';
const RUC_INVALIDO     = '1790001239001';

// ── Pruebas HTTP ──────────────────────────────────────────────────────────────

test('GET / renders the contacts index', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/');

    assert.equal(response.status, 200);
    assert.match(response.text, /Directorio/);
    assert.match(response.text, /Añadir contacto/);
  } finally {
    close();
  }
});

test('POST /contacts creates a contact and redirects to the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com', type: 'persona', identification: CEDULA_VALIDA });

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.match(indexResponse.text, /ada@example.com/);
  } finally {
    close();
  }
});

test('POST /contacts rechaza cédula inválida y devuelve 422', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Nombre Test', phone: '', email: '', type: 'persona', identification: CEDULA_INVALIDA });

    assert.equal(response.status, 422);
    assert.match(response.text, /no es válida/);
  } finally {
    close();
  }
});

test('POST /contacts rechaza RUC inválido para empresa y devuelve 422', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Mi Empresa', phone: '', email: '', type: 'empresa', identification: RUC_INVALIDO });

    assert.equal(response.status, 422);
    assert.match(response.text, /no es válida/);
  } finally {
    close();
  }
});

test('POST /contacts acepta RUC válido para empresa', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Mi Empresa SA', phone: '', email: '', type: 'empresa', identification: RUC_VALIDO });

    assert.equal(response.status, 302);
    assert.equal(response.headers.location, '/');
  } finally {
    close();
  }
});

test('GET /contacts/:id renders an existing contact', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com', type: 'persona', identification: '1700102039' });

    const response = await request(app).get('/contacts/1');

    assert.equal(response.status, 200);
    assert.match(response.text, /Grace Hopper/);
    assert.match(response.text, /456/);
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
      .send({ name: 'Katherine Johnson', phone: '789', email: 'kat@example.com', type: 'persona', identification: '1804455663' });

    const response = await request(app).get('/contacts/1/edit');

    assert.equal(response.status, 200);
    assert.match(response.text, /Editar contacto/);
    assert.match(response.text, /Katherine Johnson/);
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
      .send({ name: 'Old Name', phone: '111', email: 'old@example.com', type: 'persona', identification: CEDULA_VALIDA });

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send({ name: 'New Name', phone: '222', email: 'new@example.com', type: 'persona', identification: '1700102039' });

    assert.equal(updateResponse.status, 302);
    assert.equal(updateResponse.headers.location, '/contacts/1');

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /New Name/);
    assert.match(detailResponse.text, /new@example.com/);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit rechaza identificación inválida y devuelve 422', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Old Name', phone: '111', email: 'old@example.com', type: 'persona', identification: CEDULA_VALIDA });

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send({ name: 'Old Name', phone: '111', email: 'old@example.com', type: 'persona', identification: CEDULA_INVALIDA });

    assert.equal(updateResponse.status, 422);
    assert.match(updateResponse.text, /no es válida/);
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

test('GET /contacts/search?q= devuelve contacto que coincide', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com', type: 'persona', identification: CEDULA_VALIDA });
    await request(app).post('/contacts').type('form').send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com', type: 'persona', identification: '1700102039' });
    const res = await request(app).get('/contacts/search?q=ada');
    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
  } finally { close(); }
});

test('GET /contacts/search?q= excluye contactos que no coinciden', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com', type: 'persona', identification: CEDULA_VALIDA });
    await request(app).post('/contacts').type('form').send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com', type: 'persona', identification: '1700102039' });
    const res = await request(app).get('/contacts/search?q=ada');
    assert.equal(res.status, 200);
    assert.doesNotMatch(res.text, /Grace Hopper/);
  } finally { close(); }
});

test('GET /contacts/search?q= encuentra nombres con tildes sin tipear el acento', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Andrés García', phone: '789', email: 'andres@example.com', type: 'persona', identification: '1804455663' });
    const res = await request(app).get('/contacts/search?q=andres');
    assert.equal(res.status, 200);
    assert.match(res.text, /Andrés García/);
  } finally { close(); }
});

test('GET /contacts/search con q vacío devuelve todos los contactos', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com', type: 'persona', identification: CEDULA_VALIDA });
    await request(app).post('/contacts').type('form').send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com', type: 'persona', identification: '1700102039' });
    const res = await request(app).get('/contacts/search?q=');
    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
    assert.match(res.text, /Grace Hopper/);
  } finally { close(); }
});
