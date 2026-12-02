const { app, BrowserWindow, shell } = require('electron');
const express = require('express');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

let mainWindow = null;
let httpServer = null;

function getDataPaths() {
  const baseDir = path.join(app.getPath('userData'), 'oficina-data');
  return {
    DATA_DIR: baseDir,
    DB_FILE: path.join(baseDir, 'oficina-db.json'),
    ATTACHMENTS_DIR: path.join(baseDir, 'attachments'),
    ATTACHMENTS_INDEX_FILE: path.join(baseDir, 'attachments-index.json'),
  };
}

function ensureDataDirs(paths) {
  if (!fs.existsSync(paths.DATA_DIR)) {
    fs.mkdirSync(paths.DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(paths.ATTACHMENTS_DIR)) {
    fs.mkdirSync(paths.ATTACHMENTS_DIR, { recursive: true });
  }
}

function readDbState(paths) {
  ensureDataDirs(paths);
  if (!fs.existsSync(paths.DB_FILE)) {
    return {
      initialized: false,
      updatedAt: 0,
      orders: [],
      parts: [],
      config: null,
    };
  }
  try {
    const raw = fs.readFileSync(paths.DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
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

function writeDbState(paths, next) {
  ensureDataDirs(paths);
  const tmpFile = `${paths.DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next), 'utf-8');
  fs.renameSync(tmpFile, paths.DB_FILE);
}

function readAttachmentsIndex(paths) {
  ensureDataDirs(paths);
  if (!fs.existsSync(paths.ATTACHMENTS_INDEX_FILE)) return {};
  try {
    const raw = fs.readFileSync(paths.ATTACHMENTS_INDEX_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAttachmentsIndex(paths, index) {
  ensureDataDirs(paths);
  const tmpFile = `${paths.ATTACHMENTS_INDEX_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(index, null, 2), 'utf-8');
  fs.renameSync(tmpFile, paths.ATTACHMENTS_INDEX_FILE);
}

function sanitizeFileName(name) {
  const base = path.basename(name || 'anexo.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || `anexo_${Date.now()}.bin`;
}

function getLocalLanUrls(port) {
  const nets = os.networkInterfaces();
  const urls = [];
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

async function migrateLegacyFileOriginIfNeeded(distIndexPath, paths) {
  if (fs.existsSync(paths.DB_FILE)) return;
  if (!fs.existsSync(distIndexPath)) return;

  let migWin = null;
  try {
    migWin = new BrowserWindow({
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    await Promise.race([
      new Promise(resolve => {
        migWin.webContents.once('did-finish-load', resolve);
        migWin.loadFile(distIndexPath).catch(resolve);
      }),
      new Promise(resolve => setTimeout(resolve, 2500)),
    ]);

    const legacy = await Promise.race([
      migWin.webContents.executeJavaScript(`
        (async () => {
          try {
            const orderKeys = ['c_oficina_orders_v9','c_oficina_orders_v8','c_oficina_orders_v7','c_oficina_orders_v6','c_oficina_orders_v5','c_oficina_orders_v4','c_oficina_orders_v3','c_oficina_orders_v2','c_oficina_orders_v1','c_oficina_orders'];
            const partsKeys = ['c_oficina_parts_v9','c_oficina_parts_v8','c_oficina_parts_v7','c_oficina_parts_v6','c_oficina_parts_v5','c_oficina_parts_v4','c_oficina_parts_v3','c_oficina_parts_v2','c_oficina_parts_v1','c_oficina_parts'];
            const configKeys = ['c_oficina_config_v3','c_oficina_config_v2','c_oficina_config_v1','c_oficina_config'];
            let orders = null;
            let parts = null;
            let config = null;
            let attachments = [];
            for (const k of orderKeys) {
              const raw = localStorage.getItem(k);
              if (raw) { const p = JSON.parse(raw); if (Array.isArray(p) && p.length > 0) { orders = p; break; } }
            }
            for (const k of partsKeys) {
              const raw = localStorage.getItem(k);
              if (raw) { const p = JSON.parse(raw); if (Array.isArray(p) && p.length > 0) { parts = p; break; } }
            }
            for (const k of configKeys) {
              const raw = localStorage.getItem(k);
              if (raw) { const p = JSON.parse(raw); if (p && typeof p === 'object') { config = p; break; } }
            }
            await new Promise(res => {
              const req = indexedDB.open('oficina_tec_mov_db', 2);
              req.onerror = () => res(null);
              req.onsuccess = async () => {
                const db = req.result;
                if (!orders && db.objectStoreNames.contains('backups')) {
                  await new Promise(r2 => {
                    const tx = db.transaction('backups', 'readonly');
                    const getReq = tx.objectStore('backups').get('latest_auto_backup');
                    getReq.onsuccess = () => {
                      const snap = getReq.result;
                      if (snap && Array.isArray(snap.orders) && snap.orders.length > 0) {
                        orders = snap.orders;
                        if (Array.isArray(snap.parts)) parts = snap.parts;
                        if (snap.config) config = snap.config;
                      }
                      r2();
                    };
                    getReq.onerror = () => r2();
                  });
                }
                if (db.objectStoreNames.contains('attachments')) {
                  await new Promise(r3 => {
                    const tx = db.transaction('attachments', 'readonly');
                    const allReq = tx.objectStore('attachments').getAll();
                    allReq.onsuccess = async () => {
                      const recs = allReq.result || [];
                      for (const rec of recs) {
                        if (rec && rec.blob) {
                          const dataUrl = await new Promise(rf => {
                            const fr = new FileReader();
                            fr.onloadend = () => rf(String(fr.result || ''));
                            fr.onerror = () => rf('');
                            fr.readAsDataURL(rec.blob);
                          });
                          if (dataUrl) {
                            attachments.push({
                              orderId: rec.orderId,
                              slot: rec.slot,
                              fileName: rec.fileName,
                              mimeType: rec.mimeType || 'application/octet-stream',
                              uploadedAt: rec.uploadedAt || new Date().toISOString(),
                              dataUrl
                            });
                          }
                        }
                      }
                      r3();
                    };
                    allReq.onerror = () => r3();
                  });
                }
                res(null);
              };
            });
            return orders ? { orders, parts: parts || [], config, attachments } : null;
          } catch {
            return null;
          }
        })()
      `),
      new Promise(resolve => setTimeout(() => resolve(null), 3500)),
    ]);

    if (legacy && Array.isArray(legacy.orders) && legacy.orders.length > 0) {
      writeDbState(paths, {
        initialized: true,
        updatedAt: Date.now(),
        orders: legacy.orders,
        parts: Array.isArray(legacy.parts) ? legacy.parts : [],
        config: legacy.config || null,
      });

      if (Array.isArray(legacy.attachments) && legacy.attachments.length > 0) {
        ensureDataDirs(paths);
        const index = readAttachmentsIndex(paths);
        for (const att of legacy.attachments) {
          const safeName = sanitizeFileName(att.fileName || `${att.orderId}_${att.slot}.bin`);
          const commaIdx = String(att.dataUrl || '').indexOf(',');
          const b64 = commaIdx >= 0 ? att.dataUrl.slice(commaIdx + 1) : '';
          if (!b64) continue;
          const buf = Buffer.from(b64, 'base64');
          fs.writeFileSync(path.join(paths.ATTACHMENTS_DIR, safeName), buf);
          index[`${att.orderId}::${att.slot}`] = {
            orderId: att.orderId,
            slot: att.slot,
            fileName: safeName,
            mimeType: att.mimeType || 'application/octet-stream',
            size: buf.length,
            uploadedAt: att.uploadedAt || new Date().toISOString(),
          };
        }
        writeAttachmentsIndex(paths, index);
      }
    }
  } catch {
    // non-fatal migration fallback
  } finally {
    if (migWin && !migWin.isDestroyed()) {
      migWin.destroy();
    }
  }
}

function startEmbeddedServer(distDir, paths) {
  return new Promise(resolve => {
    const expressApp = express();
    expressApp.use(express.json({ limit: '50mb' }));

    expressApp.get('/api/network/info', (_req, res) => {
      const db = readDbState(paths);
      const index = readAttachmentsIndex(paths);
      res.json({
        ok: true,
        hostname: os.hostname(),
        port: PORT,
        urls: getLocalLanUrls(PORT),
        initialized: db.initialized,
        updatedAt: db.updatedAt,
        ordersCount: db.orders.length,
        attachmentsCount: Object.keys(index).length,
        attachmentsFolder: paths.ATTACHMENTS_DIR,
      });
    });

    expressApp.get('/api/sync/state', (_req, res) => {
      res.json(readDbState(paths));
    });

    expressApp.put('/api/sync/state', (req, res) => {
      try {
        const body = req.body;
        if (!body || !Array.isArray(body.orders) || !Array.isArray(body.parts)) {
          res.status(400).json({ error: 'Payload inválido para sincronização.' });
          return;
        }
        const nextUpdatedAt = Date.now();
        writeDbState(paths, {
          initialized: true,
          updatedAt: nextUpdatedAt,
          orders: body.orders,
          parts: body.parts,
          config: body.config || null,
        });
        res.json({ ok: true, updatedAt: nextUpdatedAt });
      } catch (err) {
        console.error('Sync write error:', err);
        res.status(500).json({ error: 'Falha ao salvar dados compartilhados.' });
      }
    });

    expressApp.get('/api/attachments/:orderId/:slot', (req, res) => {
      const orderId = String(req.params.orderId || '').trim();
      const slot = String(req.params.slot || '').trim();
      const key = `${orderId}::${slot}`;
      const index = readAttachmentsIndex(paths);
      const entry = index[key];
      if (!entry) {
        res.status(404).json({ error: 'Anexo não encontrado.' });
        return;
      }
      const filePath = path.join(paths.ATTACHMENTS_DIR, entry.fileName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Arquivo do anexo não encontrado.' });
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

    expressApp.put('/api/attachments/:orderId/:slot', (req, res) => {
      try {
        const orderId = String(req.params.orderId || '').trim();
        const slot = String(req.params.slot || '').trim();
        const body = req.body;
        if (!orderId || !slot || !body?.dataUrl) {
          res.status(400).json({ error: 'Dados do anexo incompletos.' });
          return;
        }
        const safeName = sanitizeFileName(body.fileName || `${orderId}_${slot}.bin`);
        const commaIdx = body.dataUrl.indexOf(',');
        const base64Part = commaIdx >= 0 ? body.dataUrl.slice(commaIdx + 1) : body.dataUrl;
        const buf = Buffer.from(base64Part, 'base64');
        ensureDataDirs(paths);
        fs.writeFileSync(path.join(paths.ATTACHMENTS_DIR, safeName), buf);

        const index = readAttachmentsIndex(paths);
        index[`${orderId}::${slot}`] = {
          orderId,
          slot,
          fileName: safeName,
          mimeType: body.mimeType || 'application/octet-stream',
          size: buf.length,
          uploadedAt: new Date().toISOString(),
        };
        writeAttachmentsIndex(paths, index);
        res.json({ ok: true, fileName: safeName, size: buf.length });
      } catch (err) {
        console.error('Attachment upload error:', err);
        res.status(500).json({ error: 'Falha ao salvar anexo.' });
      }
    });

    expressApp.delete('/api/attachments/order/:orderId', (req, res) => {
      const orderId = String(req.params.orderId || '').trim();
      const index = readAttachmentsIndex(paths);
      let changed = false;
      for (const key of Object.keys(index)) {
        if (index[key].orderId === orderId) {
          const filePath = path.join(paths.ATTACHMENTS_DIR, index[key].fileName);
          try {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          } catch {
            // ignore
          }
          delete index[key];
          changed = true;
        }
      }
      if (changed) writeAttachmentsIndex(paths, index);
      res.json({ ok: true });
    });

    expressApp.delete('/api/attachments/:orderId/:slot', (req, res) => {
      const orderId = String(req.params.orderId || '').trim();
      const slot = String(req.params.slot || '').trim();
      const key = `${orderId}::${slot}`;
      const index = readAttachmentsIndex(paths);
      const entry = index[key];
      if (entry) {
        const filePath = path.join(paths.ATTACHMENTS_DIR, entry.fileName);
        try {
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
        delete index[key];
        writeAttachmentsIndex(paths, index);
      }
      res.json({ ok: true });
    });

    expressApp.use(express.static(distDir));
    expressApp.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });

    httpServer = http.createServer(expressApp);
    httpServer.on('error', err => {
      if (err && err.code === 'EADDRINUSE') {
        resolve(`http://127.0.0.1:${PORT}`);
      } else {
        resolve(null);
      }
    });
    httpServer.listen(PORT, HOST, () => {
      resolve(`http://127.0.0.1:${PORT}`);
    });
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const distDir = path.join(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    const paths = getDataPaths();

    await migrateLegacyFileOriginIfNeeded(distIndexPath, paths);
    const serverUrl = await startEmbeddedServer(distDir, paths);

    mainWindow = new BrowserWindow({
      width: 1360,
      height: 860,
      autoHideMenuBar: true,
      title: 'CONTROLE DE OFICINA TEC. MOV.',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        shell.openExternal(url);
      }
      return { action: 'deny' };
    });

    if (serverUrl) {
      mainWindow.loadURL(serverUrl);
    } else {
      mainWindow.loadFile(distIndexPath);
    }
  });

  app.on('window-all-closed', () => {
    if (httpServer) {
      try {
        httpServer.close();
      } catch {
        // ignore
      }
    }
    if (process.platform !== 'darwin') app.quit();
  });
}
