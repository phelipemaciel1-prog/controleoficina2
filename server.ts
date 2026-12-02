import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AppConfig, ServiceOrder } from './src/types';

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'oficina-db.json');
const ATTACHMENTS_DIR = path.join(DATA_DIR, 'attachments');
const ATTACHMENTS_INDEX_FILE = path.join(DATA_DIR, 'attachments-index.json');

interface PersistedDbState {
  initialized: boolean;
  updatedAt: number;
  orders: ServiceOrder[];
  parts: string[];
  config: Partial<AppConfig> | null;
}

interface AttachmentIndexEntry {
  orderId: string;
  slot: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

function ensureDataDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ATTACHMENTS_DIR)) {
    fs.mkdirSync(ATTACHMENTS_DIR, { recursive: true });
  }
}

function readDbState(): PersistedDbState {
  ensureDataDirs();
  if (!fs.existsSync(DB_FILE)) {
    return {
      initialized: false,
      updatedAt: 0,
      orders: [],
      parts: [],
      config: null,
    };
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedDbState>;
    return {
      initialized: Boolean(parsed.initialized),
      updatedAt: Number(parsed.updatedAt || 0),
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      parts: Array.isArray(parsed.parts) ? parsed.parts : [],
      config: parsed.config && typeof parsed.config === 'object' ? parsed.config : null,
    };
  } catch {
    return {
      initialized: false,
      updatedAt: 0,
      orders: [],
      parts: [],
      config: null,
    };
  }
}

function writeDbState(next: PersistedDbState): void {
  ensureDataDirs();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function readAttachmentsIndex(): Record<string, AttachmentIndexEntry> {
  ensureDataDirs();
  if (!fs.existsSync(ATTACHMENTS_INDEX_FILE)) return {};
  try {
    const raw = fs.readFileSync(ATTACHMENTS_INDEX_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, AttachmentIndexEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAttachmentsIndex(index: Record<string, AttachmentIndexEntry>): void {
  ensureDataDirs();
  const tmpFile = `${ATTACHMENTS_INDEX_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(index, null, 2), 'utf-8');
  fs.renameSync(tmpFile, ATTACHMENTS_INDEX_FILE);
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name || 'anexo.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || `anexo_${Date.now()}.bin`;
}

function getLocalLanUrls(port: number): string[] {
  const nets = os.networkInterfaces();
  const urls: string[] = [];
  for (const name of Object.keys(nets)) {
    const ifaceList = nets[name] || [];
    for (const iface of ifaceList) {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(`http://${iface.address}:${port}`);
      }
    }
  }
  return Array.from(new Set(urls));
}

async function startServer(): Promise<void> {
  ensureDataDirs();
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/network/info', (_req, res) => {
    const db = readDbState();
    const index = readAttachmentsIndex();
    res.json({
      ok: true,
      hostname: os.hostname(),
      port: PORT,
      urls: getLocalLanUrls(PORT),
      initialized: db.initialized,
      updatedAt: db.updatedAt,
      ordersCount: db.orders.length,
      attachmentsCount: Object.keys(index).length,
      attachmentsFolder: ATTACHMENTS_DIR,
    });
  });

  app.get('/api/sync/state', (_req, res) => {
    const db = readDbState();
    res.json(db);
  });

  app.put('/api/sync/state', (req, res) => {
    try {
      const body = req.body as Partial<PersistedDbState> | undefined;
      if (!body || !Array.isArray(body.orders) || !Array.isArray(body.parts)) {
        res.status(400).json({ error: 'Payload inválido para sincronização.' });
        return;
      }

      const nextUpdatedAt = Date.now();
      const nextState: PersistedDbState = {
        initialized: true,
        updatedAt: nextUpdatedAt,
        orders: body.orders,
        parts: body.parts,
        config: body.config || null,
      };
      writeDbState(nextState);
      res.json({ ok: true, updatedAt: nextUpdatedAt });
    } catch (err) {
      console.error('Sync write error:', err);
      res.status(500).json({ error: 'Falha ao salvar dados compartilhados no servidor.' });
    }
  });

  app.get('/api/attachments/:orderId/:slot', (req, res) => {
    const orderId = String(req.params.orderId || '').trim();
    const slot = String(req.params.slot || '').trim();
    const key = `${orderId}::${slot}`;
    const index = readAttachmentsIndex();
    const entry = index[key];
    if (!entry) {
      res.status(404).json({ error: 'Anexo não encontrado no servidor.' });
      return;
    }

    const filePath = path.join(ATTACHMENTS_DIR, entry.fileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Arquivo físico do anexo não encontrado.' });
      return;
    }

    const buf = fs.readFileSync(filePath);
    const dataUrl = `data:${entry.mimeType || 'application/octet-stream'};base64,${buf.toString('base64')}`;
    res.json({
      ok: true,
      orderId: entry.orderId,
      slot: entry.slot,
      fileName: entry.fileName,
      mimeType: entry.mimeType,
      uploadedAt: entry.uploadedAt,
      dataUrl,
    });
  });

  app.put('/api/attachments/:orderId/:slot', (req, res) => {
    try {
      const orderId = String(req.params.orderId || '').trim();
      const slot = String(req.params.slot || '').trim();
      const body = req.body as {
        fileName?: string;
        mimeType?: string;
        dataUrl?: string;
      };
      if (!orderId || !slot || !body?.dataUrl) {
        res.status(400).json({ error: 'Dados do anexo incompletos.' });
        return;
      }

      const safeName = sanitizeFileName(body.fileName || `${orderId}_${slot}.bin`);
      const commaIdx = body.dataUrl.indexOf(',');
      const base64Part = commaIdx >= 0 ? body.dataUrl.slice(commaIdx + 1) : body.dataUrl;
      const buf = Buffer.from(base64Part, 'base64');

      ensureDataDirs();
      fs.writeFileSync(path.join(ATTACHMENTS_DIR, safeName), buf);

      const index = readAttachmentsIndex();
      const key = `${orderId}::${slot}`;
      index[key] = {
        orderId,
        slot,
        fileName: safeName,
        mimeType: body.mimeType || 'application/octet-stream',
        size: buf.length,
        uploadedAt: new Date().toISOString(),
      };
      writeAttachmentsIndex(index);

      res.json({ ok: true, fileName: safeName, size: buf.length });
    } catch (err) {
      console.error('Attachment upload error:', err);
      res.status(500).json({ error: 'Falha ao salvar anexo no servidor.' });
    }
  });

  app.delete('/api/attachments/order/:orderId', (req, res) => {
    const orderId = String(req.params.orderId || '').trim();
    const index = readAttachmentsIndex();
    let changed = false;
    for (const key of Object.keys(index)) {
      if (index[key].orderId === orderId) {
        const filePath = path.join(ATTACHMENTS_DIR, index[key].fileName);
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
        delete index[key];
        changed = true;
      }
    }
    if (changed) writeAttachmentsIndex(index);
    res.json({ ok: true });
  });

  app.delete('/api/attachments/:orderId/:slot', (req, res) => {
    const orderId = String(req.params.orderId || '').trim();
    const slot = String(req.params.slot || '').trim();
    const key = `${orderId}::${slot}`;
    const index = readAttachmentsIndex();
    const entry = index[key];
    if (entry) {
      const filePath = path.join(ATTACHMENTS_DIR, entry.fileName);
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // ignore
      }
      delete index[key];
      writeAttachmentsIndex(index);
    }
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    const lanUrls = getLocalLanUrls(PORT);
    console.log(`Servidor Oficina TEC. MOV. ativo em http://localhost:${PORT}`);
    if (lanUrls.length > 0) {
      console.log(`Acesso na Rede Local (outros PCs/celulares): ${lanUrls.join(' | ')}`);
    }
  });
}

startServer().catch(err => {
  console.error('Erro ao iniciar servidor:', err);
  process.exit(1);
});
