import {lazy, type ComponentType, type LazyExoticComponent} from 'react';

const CHUNK_RELOAD_GUARD_KEY = 'tatkhalsa_chunk_reload_v1';

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const msg =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : String(error);
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|dynamically imported module/i.test(
    msg,
  );
}

/**
 * Wraps React.lazy with an automatic retry and stale-deployment recovery:
 * if a hashed JS chunk fails to load after a fresh deploy, attempts one retry
 * and then triggers a single cache-cleared reload (guarded by sessionStorage).
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{default: T}>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await loader();
    } catch (firstError) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 150));
        return await loader();
      } catch (retryError) {
        if (typeof window !== 'undefined' && isChunkLoadError(retryError || firstError)) {
          try {
            const now = Date.now();
            const lastReloadRaw = window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY);
            const lastReloadMs = lastReloadRaw ? Number(lastReloadRaw) : 0;
            if (!Number.isFinite(lastReloadMs) || now - lastReloadMs > 15000) {
              window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(now));
              if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
                await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
              }
              window.location.reload();
              return await new Promise<{default: T}>(() => {});
            }
          } catch {
            // Fall through and let TabErrorBoundary present recovery UI
          }
        }
        throw retryError;
      }
    }
  });
}
