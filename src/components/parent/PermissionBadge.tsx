import type { ItemState, Overall } from '@/lib/client/permission-view';
import { OVERALL_LABELS } from '@/lib/client/permission-view';

const BASE = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 px-3 py-0.5 text-sm font-bold';
const GOOD = 'border-leaf bg-green-50 text-green-900';
const WAIT = 'border-marigold bg-marigold-soft text-ink';
const BAD = 'border-danger bg-red-50 text-danger';
const OFF = 'border-line bg-surface text-soft';

const ITEM: Record<ItemState, [string, string]> = { granted: ['✓ Granted', GOOD], 'not-granted': ['Not granted', OFF], pending: ['Pending', WAIT], error: ['Error', BAD] };
const OVERALL: Record<Overall, string> = { all: GOOD, some: WAIT, none: OFF, renew: WAIT, 'not-needed': OFF };

export function ItemBadge({ state, purpose }: { state: ItemState; purpose: string }) {
  return <span className={`${BASE} ${ITEM[state][1]}`} data-testid={`state-${purpose}`} data-state={state}>{ITEM[state][0]}</span>;
}

export function OverallBadge({ state }: { state: Overall }) {
  return <span className={`${BASE} ${OVERALL[state]}`} data-testid="permission-overall" data-state={state}>{state === 'all' ? '✓ ' : ''}{OVERALL_LABELS[state]}</span>;
}
