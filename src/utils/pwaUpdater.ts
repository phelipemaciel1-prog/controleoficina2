import { registerSW } from 'virtual:pwa-register';

type UpdateListener = (needRefresh: boolean) => void;

let needRefreshState = false;
let swRegistration: ServiceWorkerRegistration | undefined;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | undefined;
const listeners = new Set<UpdateListener>();

function notify() {
  for (const l of listeners) {
    l(needRefreshState);
  }
}

export function initPWAUpdater() {
  if (updateSWFn) return;

  updateSWFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefreshState = true;
      notify();
    },
    onRegisteredSW(_swUrl, r) {
      swRegistration = r;
      if (r) {
        // Check for updates periodically and when window regains focus
        setInterval(() => {
          r.update().catch(() => {});
        }, 60 * 1000);

        window.addEventListener('focus', () => {
          r.update().catch(() => {});
        });
      }
    },
  });
}

export function subscribePWAUpdate(listener: UpdateListener): () => void {
  listeners.add(listener);
  listener(needRefreshState);
  return () => {
    listeners.delete(listener);
  };
}

export async function checkAndApplyPWAUpdate(): Promise<'updated' | 'up-to-date'> {
  if (needRefreshState && updateSWFn) {
    await updateSWFn(true);
    return 'updated';
  }

  if (swRegistration) {
    try {
      await swRegistration.update();
      if (swRegistration.waiting) {
        swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
        window.location.reload();
        return 'updated';
      }
    } catch {
      // fallback below
    }
  }

  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update();
      if (reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        window.location.reload();
        return 'updated';
      }
    }
  }

  return 'up-to-date';
}
