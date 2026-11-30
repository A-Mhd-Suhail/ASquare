import type { Metric, MetricName } from '../classroom/types';

const KEY = 'avt:v1:metrics';

/** Response timings measured on this device. No question text is kept. */
export function addMetric(metric: Metric) {
  try {
    const list = readMetrics();
    list.push({ ...metric, ms: Math.round(metric.ms * 10) / 10 });
    localStorage.setItem(KEY, JSON.stringify(list.slice(-400)));
  } catch { /* storage unavailable */ }
}

export function readMetrics(): Metric[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Metric[]; } catch { return []; }
}

export function summarise(metrics: Metric[]) {
  const groups = new Map<string, number[]>();
  for (const m of metrics) {
    const key = `${m.name}|${m.source ?? ''}`;
    groups.set(key, [...(groups.get(key) ?? []), m.ms]);
  }
  return [...groups.entries()].map(([key, values]) => {
    const [name, source] = key.split('|') as [MetricName, string];
    const sorted = [...values].sort((a, b) => a - b);
    const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
    return { name, source, count: sorted.length, median: at(0.5), p95: at(0.95) };
  });
}
