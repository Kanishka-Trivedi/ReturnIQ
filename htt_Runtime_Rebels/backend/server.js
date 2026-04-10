require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const STORE_PATH = path.resolve(__dirname, '..', 'shared', 'store.json');

// Middleware
app.use(cors());
app.use(express.json());

// Helper to read store
async function readStore() {
  try {
    const content = await fs.readFile(STORE_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    return { returns: [], dropoffs: [], events: [], lastUpdated: new Date().toISOString() };
  }
}

// Helper to write store
async function writeStore(store) {
  store.lastUpdated = new Date().toISOString();
  await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

// ─── Routes ──────────────────────────────────────────────────────────

// Health Check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Returns
app.get('/api/returns', async (req, res) => {
  const store = await readStore();
  res.json(store.returns);
});

app.get('/api/returns/:id', async (req, res) => {
  const store = await readStore();
  const ret = store.returns.find(r => r.id === req.params.id || r.return_id === req.params.id);
  if (!ret) return res.status(404).json({ error: 'Return not found' });
  res.json(ret);
});

app.post('/api/returns', async (req, res) => {
  const store = await readStore();
  const existing = store.returns.findIndex(r => r.id === req.body.id);
  if (existing >= 0) {
    store.returns[existing] = { ...store.returns[existing], ...req.body, updated_at: new Date().toISOString() };
  } else {
    store.returns.unshift({ ...req.body, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  }
  await writeStore(store);
  res.json(existing >= 0 ? store.returns[existing] : store.returns[0]);
});

app.patch('/api/returns/:id', async (req, res) => {
  const store = await readStore();
  const idx = store.returns.findIndex(r => r.id === req.params.id || r.return_id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Return not found' });
  store.returns[idx] = { ...store.returns[idx], ...req.body, updated_at: new Date().toISOString() };
  await writeStore(store);
  res.json(store.returns[idx]);
});

// Dropoffs
app.get('/api/dropoffs', async (req, res) => {
  const store = await readStore();
  res.json(store.dropoffs);
});

app.get('/api/dropoffs/store/:kiranaId', async (req, res) => {
  const store = await readStore();
  const filtered = store.dropoffs.filter(d => d.kirana_id === req.params.kiranaId);
  res.json(filtered);
});

app.post('/api/dropoffs', async (req, res) => {
  const store = await readStore();
  const existing = store.dropoffs.findIndex(d => d.id === req.body.id);
  if (existing >= 0) {
    store.dropoffs[existing] = { ...store.dropoffs[existing], ...req.body };
  } else {
    store.dropoffs.unshift({ ...req.body, created_at: new Date().toISOString() });
  }
  await writeStore(store);
  res.json(existing >= 0 ? store.dropoffs[existing] : store.dropoffs[0]);
});

app.patch('/api/dropoffs/:id', async (req, res) => {
  const store = await readStore();
  const idx = store.dropoffs.findIndex(d => d.id === req.params.id || d.return_id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Dropoff not found' });
  store.dropoffs[idx] = { ...store.dropoffs[idx], ...req.body };
  await writeStore(store);
  res.json(store.dropoffs[idx]);
});

// Events
app.get('/api/events', async (req, res) => {
  const store = await readStore();
  const { since } = req.query;
  let events = store.events;
  if (since) {
    events = events.filter(e => new Date(e.timestamp) > new Date(since));
  }
  res.json(events.slice(-200));
});

app.post('/api/events', async (req, res) => {
  const store = await readStore();
  const id = `EVT-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
  const newEvent = { ...req.body, id, timestamp: new Date().toISOString() };
  store.events.push(newEvent);
  if (store.events.length > 200) store.events.shift();
  await writeStore(store);
  res.status(201).json(newEvent);
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📂 Using store: ${STORE_PATH}`);
});
