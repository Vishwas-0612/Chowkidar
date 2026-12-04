import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { createHealthRouter, createVoicePingRouter } from './routes/health.js';

const app = express();
app.set('trust proxy', 1);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

app.use(express.json({ limit: '2mb' }));

// Phase 1 endpoints: Health check & real-phone HTTPS voice round-trip check
app.get('/api/health', createHealthRouter());
app.post('/api/voice-ping', upload.single('audio'), createVoicePingRouter());

// Phase 3 endpoint placeholders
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
