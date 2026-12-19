/**
 * Schedules non-critical startup work after first paint / browser idle time
 * to keep Total Blocking Time (TBT) minimal without delaying core calendar rendering.
 */
export function scheduleIdle(task: () => void, timeoutMs = 1500): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: {timeout?: number}) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(task, {timeout: timeoutMs});
    return () => {
      win.cancelIdleCallback?.(id);
    };
  }
  const timerId = window.setTimeout(task, 120);
  return () => {
    window.clearTimeout(timerId);
  };
}
