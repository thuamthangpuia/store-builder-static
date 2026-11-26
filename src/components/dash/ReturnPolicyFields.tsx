'use client';

import { paiseToRupees, rupeesToPaise } from '@/lib/format';
import {
  describePolicy,
  PRESET_LABELS,
  presetOf,
  withPreset,
  type PolicyPreset,
  type ReturnPolicy,
} from '@/lib/policies';

const FALLBACK_POLICY: ReturnPolicy = {
  refund: { allowed: true, days: 7 },
  exchange: { allowed: true, days: 7 },
  returnShippingFee: 0,
  conditions: '',
};

/** "Store default", or one of the presets with its own days and fee. */
export function ReturnPolicyField({
  value,
  storeDefault,
  onChange,
}: {
  value: ReturnPolicy | null;
  storeDefault: ReturnPolicy | null;
  onChange: (p: ReturnPolicy | null) => void;
}) {
  const choice = value ? presetOf(value) : 'default';
  const base = value ?? storeDefault ?? FALLBACK_POLICY;
  return (
    <>
      <label className="field">
        <span>Returns</span>
        <select
          className="select"
          value={choice}
          onChange={(e) => {
            const next = e.target.value;
            onChange(
              next === 'default'
                ? null
                : withPreset(
                    { ...base, conditions: value?.conditions ?? '' },
                    next as PolicyPreset
                  )
            );
          }}
        >
          <option value="default">
            Store default
            {storeDefault ? ` (${describePolicy(storeDefault)})` : ''}
          </option>
          {(Object.keys(PRESET_LABELS) as PolicyPreset[]).map((p) => (
            <option key={p} value={p}>
              {PRESET_LABELS[p]}
            </option>
          ))}
        </select>
      </label>
      {value && <PolicyDetails value={value} onChange={onChange} />}
    </>
  );
}

/** Days, return shipping fee and conditions for a policy that allows returns. */
export function PolicyDetails({
  value,
  onChange,
}: {
  value: ReturnPolicy;
  onChange: (p: ReturnPolicy) => void;
}) {
  const days = (s: string) => Math.max(0, Math.min(90, Number(s) || 0));
  if (!value.refund.allowed && !value.exchange.allowed) return null;
  return (
    <>
      <div className="row">
        {value.exchange.allowed && (
          <label className="field" style={{ flex: 1 }}>
            <span>Exchange days</span>
            <input
              className="input"
              inputMode="numeric"
              value={value.exchange.days}
              onChange={(e) =>
                onChange({
                  ...value,
                  exchange: { allowed: true, days: days(e.target.value) },
                })
              }
            />
          </label>
        )}
        {value.refund.allowed && (
          <label className="field" style={{ flex: 1 }}>
            <span>Refund days</span>
            <input
              className="input"
              inputMode="numeric"
              value={value.refund.days}
              onChange={(e) =>
                onChange({
                  ...value,
                  refund: { allowed: true, days: days(e.target.value) },
                })
              }
            />
          </label>
        )}
      </div>
      {value.refund.allowed && (
        <label className="field">
          <span>Return shipping fee ₹</span>
          <input
            className="input"
            inputMode="numeric"
            value={paiseToRupees(value.returnShippingFee)}
            onChange={(e) =>
              onChange({
                ...value,
                returnShippingFee: rupeesToPaise(e.target.value),
              })
            }
          />
          <small>Taken off refunds. Exchanges are free.</small>
        </label>
      )}
      <label className="field">
        <span>Conditions</span>
        <textarea
          className="textarea"
          rows={2}
          maxLength={500}
          placeholder="e.g. Unworn, with the original box and tags"
          value={value.conditions}
          onChange={(e) => onChange({ ...value, conditions: e.target.value })}
        />
      </label>
    </>
  );
}
