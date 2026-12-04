import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config } from './config.js';
import { createHealthRouter } from './routes/health.js';

const app = express();

app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', createHealthRouter());

// Baseline placeholder endpoints (to be implemented in Phase 3)
app.post('/api/mode-a/turn', (req, res) => {
  res.status(501).json({ error: 'Mode A endpoint scheduled for Phase 3' });
});
app.post('/api/mode-b/turn', (req, res) => {
  res.status(501).json({ error: 'Mode B endpoint scheduled for Phase 3' });
});
app.post('/api/mode-c/start', (req, res) => {
  res.status(501).json({ error: 'Mode C start endpoint scheduled for Phase 3' });
});
app.post('/api/mode-c/turn', (req, res) => {
  res.status(501).json({ error: 'Mode C turn endpoint scheduled for Phase 3' });
});

// Serve built React PWA (single unified service)
if (fs.existsSync(config.clientDistDir)) {
  app.use(express.static(config.clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(config.clientDistDir, 'index.html'));
  });
}

app.listen(config.port, () => {
  console.log(`Chaowkidar server listening on http://localhost:${config.port}`);
});
