export type TaskFilter = 'all' | 'active' | 'attention' | 'ended';

export function taskGroup(state: string): Exclude<TaskFilter, 'all'> {
  if (['succeeded', 'completed', 'cancelled'].includes(state)) return 'ended';
  if (['queued', 'running', 'preparing', 'uploading', 'verifying', 'cancelling'].includes(state)) return 'active';
  return 'attention';
}

export function transferEstimate(start: { time: number; offset: number }, sent: number, size: number, now: number) {
  const elapsed = now - start.time;
  if (elapsed < 250 || sent <= start.offset || sent >= size) return;
  const rate = (sent - start.offset) * 1000 / elapsed;
  return { rate, seconds: Math.ceil((size - sent) / rate) };
}
