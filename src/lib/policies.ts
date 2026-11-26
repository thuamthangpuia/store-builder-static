/** Returns policies, as the API stores them (apps/api/src/lib/policies.ts). */
export type ReturnPolicy = {
  refund: { allowed: boolean; days: number };
  exchange: { allowed: boolean; days: number };
  /** Paise deducted from refunds. */
  returnShippingFee: number;
  conditions: string;
};

export type StoreReturnSettings = ReturnPolicy & {
  assumeDeliveredAfterDays: number;
};

export type CodSettings = {
  enabled: boolean;
  fee: number;
  minOrder: number | null;
  maxOrder: number | null;
  states: string[] | null;
  requireConfirmation: boolean;
  autoCancelHours: number;
};

export type PolicyPreset = 'both' | 'exchange' | 'refund' | 'final';

export const PRESET_LABELS: Record<PolicyPreset, string> = {
  both: 'Refund and exchange',
  exchange: 'Exchange only',
  refund: 'Refund only',
  final: 'Final sale (no returns)',
};

export function presetOf(p: ReturnPolicy): PolicyPreset {
  if (p.refund.allowed && p.exchange.allowed) return 'both';
  if (p.exchange.allowed) return 'exchange';
  if (p.refund.allowed) return 'refund';
  return 'final';
}

/** Apply a preset, keeping the day counts already set (or sensible ones). */
export function withPreset(
  p: ReturnPolicy,
  preset: PolicyPreset
): ReturnPolicy {
  const days = (d: number) => (d > 0 ? d : 7);
  return {
    ...p,
    refund: {
      allowed: preset === 'both' || preset === 'refund',
      days: days(p.refund.days),
    },
    exchange: {
      allowed: preset === 'both' || preset === 'exchange',
      days: days(p.exchange.days),
    },
  };
}

export function describePolicy(p: ReturnPolicy): string {
  const parts: string[] = [];
  if (p.exchange.allowed && p.exchange.days > 0)
    parts.push(`Free exchange within ${p.exchange.days} days`);
  if (p.refund.allowed && p.refund.days > 0)
    parts.push(`Refund within ${p.refund.days} days`);
  return parts.length > 0 ? parts.join(' · ') : 'Final sale: no returns';
}

export const RETURN_REASON_LABELS: Record<string, string> = {
  too_small: 'Too small',
  too_big: 'Too big',
  damaged: 'Arrived damaged',
  not_as_described: 'Not as described',
  changed_mind: 'Changed my mind',
  other: 'Other',
};

export const RETURN_STATUS_LABELS: Record<string, string> = {
  requested: 'Requested',
  approved: 'Approved: send it back',
  received: 'Received',
  completed: 'Completed',
  rejected: 'Not accepted',
  cancelled: 'Withdrawn',
};
