import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { createHealthRouter, createVoicePingRouter } from './routes/health.js';
import { createModeATurnHandler } from './routes/modeA.js';
import { createModeBTurnHandler } from './routes/modeB.js';
import { createModeCHandlers } from './routes/modeC.js';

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

// Phase 3 endpoints: Modes A, B, and C
app.post(
  '/api/mode-a/turn',
  upload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'image', maxCount: 1 },
  ]),
  createModeATurnHandler(),
);
app.post('/api/mode-b/turn', upload.single('audio'), createModeBTurnHandler());

const modeC = createModeCHandlers();
app.post('/api/mode-c/start', modeC.startHandler);
app.post('/api/mode-c/turn', upload.single('audio'), modeC.turnHandler);

// Serve built React PWA (single unified service)
if (fs.existsSync(config.clientDistDir)) {
  app.use(
    express.static(config.clientDistDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    }),
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    // Never return index.html for missing JS/CSS/audio assets (prevents strict MIME errors)
    if (path.extname(req.path)) {
      return res.status(404).end();
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.sendFile(path.join(config.clientDistDir, 'index.html'));
  });
}

// Clean JSON error handler for Multer upload limits and unexpected errors
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
  return next();
});

app.listen(config.port, () => {
  console.log(`Chaowkidar server listening on http://localhost:${config.port}`);
});
