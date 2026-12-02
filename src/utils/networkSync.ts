import { AppConfig, AttachmentSlotKey, ServiceOrder } from '../types';

export interface NetworkInfoResponse {
  ok: boolean;
  hostname: string;
  port: number;
  urls: string[];
  initialized: boolean;
  updatedAt: number;
  ordersCount: number;
  attachmentsCount: number;
  attachmentsFolder?: string;
}

export interface ServerSyncState {
  initialized: boolean;
  updatedAt: number;
  orders: ServiceOrder[];
  parts: string[];
  config: Partial<AppConfig> | null;
}

export interface ServerAttachmentPayload {
  ok: boolean;
  orderId: string;
  slot: AttachmentSlotKey;
  fileName: string;
  mimeType: string;
  uploadedAt: string;
  dataUrl: string;
}

export async function fetchNetworkInfo(): Promise<NetworkInfoResponse | null> {
  try {
    const res = await fetch('/api/network/info', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as NetworkInfoResponse;
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

export async function fetchServerSyncState(): Promise<ServerSyncState | null> {
  try {
    const res = await fetch('/api/sync/state', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as ServerSyncState;
  } catch {
    return null;
  }
}

export async function pushServerSyncState(payload: {
  orders: ServiceOrder[];
  parts: string[];
  config: AppConfig;
}): Promise<{ ok: boolean; updatedAt: number } | null> {
  try {
    const res = await fetch('/api/sync/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as { ok: boolean; updatedAt: number };
  } catch {
    return null;
  }
}

export async function uploadServerAttachment(
  orderId: string,
  slot: AttachmentSlotKey,
  fileName: string,
  mimeType: string,
  dataUrl: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/attachments/${encodeURIComponent(orderId)}/${encodeURIComponent(slot)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName, mimeType, dataUrl }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchServerAttachment(
  orderId: string,
  slot: AttachmentSlotKey
): Promise<ServerAttachmentPayload | null> {
  try {
    const res = await fetch(
      `/api/attachments/${encodeURIComponent(orderId)}/${encodeURIComponent(slot)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as ServerAttachmentPayload;
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

export async function deleteServerAttachment(
  orderId: string,
  slot: AttachmentSlotKey
): Promise<void> {
  try {
    await fetch(
      `/api/attachments/${encodeURIComponent(orderId)}/${encodeURIComponent(slot)}`,
      { method: 'DELETE' }
    );
  } catch {
    // ignore offline
  }
}

export async function deleteAllServerOrderAttachments(orderId: string): Promise<void> {
  try {
    await fetch(`/api/attachments/order/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
    });
  } catch {
    // ignore offline
  }
}
