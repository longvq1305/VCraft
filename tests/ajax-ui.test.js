const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'vcraft-ajax-ui-'));
process.env.DB_FILE = path.join(testDirectory, 'ajax-ui.db');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-ajax-ui-session-secret-32chars';

const { adapter, initializeDatabase, seedDatabase } = require('../src/config/database');
const app = require('../app');

test.before(() => {
  initializeDatabase();
  seedDatabase();
});

test.after(() => {
  try {
    adapter.close();
  } finally {
    fs.rmSync(testDirectory, { recursive: true, force: true });
  }
});

test('Trang có meta csrf-token, nhúng /js/ajax.js và đầy đủ hooks DOM cho Catalog/Workshops', async () => {
  const catalogRes = await request(app).get('/catalog').expect(200);
  assert.match(catalogRes.text, /<meta name="csrf-token" content="[a-f0-9]+">/);
  assert.match(catalogRes.text, /<script src="\/js\/ajax\.js" defer><\/script>/);
  assert.match(catalogRes.text, /id="catalog-results-region"/);
  assert.match(catalogRes.text, /id="catalog-suggest-dropdown"/);

  const workshopsRes = await request(app).get('/workshops').expect(200);
  assert.match(workshopsRes.text, /<meta name="csrf-token" content="[a-f0-9]+">/);
  assert.match(workshopsRes.text, /id="workshops-results-region"/);
  assert.match(workshopsRes.text, /id="workshops-suggest-dropdown"/);

  const ajaxAsset = await request(app).get('/js/ajax.js').expect(200);
  assert.match(ajaxAsset.text, /function apiFetch/);
  assert.match(ajaxAsset.text, /function escapeHtml/);
  assert.match(ajaxAsset.text, /history\.pushState/);
});
