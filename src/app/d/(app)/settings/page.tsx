'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { money, paiseToRupees, rupeesToPaise } from '@/lib/format';
import { INDIAN_STATES } from '@/lib/india';
import {
  PRESET_LABELS,
  presetOf,
  withPreset,
  type CodSettings,
  type PolicyPreset,
  type StoreReturnSettings,
} from '@/lib/policies';
import { PolicyDetails } from '@/components/dash/ReturnPolicyFields';
import { storeUrl, useSession } from '@/components/dash/session';
import {
  Notice,
  OwnerOnly,
  PageHeader,
  PageSkeleton,
  StatusBadge,
  useAction,
  useApi,
  useConfirm,
} from '@/components/dash/ui';

type Address = {
  line1: string;
  line2?: string;
  city: string;
  stateCode: string;
  pincode: string;
};

type Settings = {
  id: string;
  name: string;
  slug: string;
  published: boolean;
  legalName: string | null;
  gstin: string | null;
  stateCode: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  address: Address | null;
  domains: { hostname: string; isPrimary: boolean }[];
  shippingRates: {
    zone: 'same_state' | 'rest_of_india';
    rate: number;
    freeAbove: number | null;
  }[];
  payment: {
    provider: string;
    mode: string;
    keyId: string;
    connectedAt: string;
    webhookUrl: string;
    accountId: string | null;
    warnings: string[];
  } | null;
  cod: CodSettings;
  returns: StoreReturnSettings;
  checklist: { business: boolean; payments: boolean };
};

const STATES = Object.entries(INDIAN_STATES).sort((a, b) =>
  a[1].localeCompare(b[1])
);

export default function SettingsPage() {
  const { role, reload: reloadSession } = useSession();
  const s = useApi<Settings>('/admin/settings');

  if (s.error) return <Notice error={s.error} />;
  if (!s.data) return <PageSkeleton cards={3} />;
  const settings = s.data;
  const update = (next: Settings) => {
    s.setData(next);
    reloadSession();
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="Opening the store, business details, payments, shipping, cash on delivery and returns."
      />
      <OwnerOnly role={role}>
        <PublishCard settings={settings} onChange={update} />
        <BusinessCard settings={settings} onChange={update} />
        <PaymentsCard settings={settings} onChange={update} />
        <ShippingCard settings={settings} onChange={update} />
        <CodCard settings={settings} onChange={update} />
        <ReturnsCard settings={settings} onChange={update} />
      </OwnerOnly>
    </>
  );
}

type CardProps = { settings: Settings; onChange: (s: Settings) => void };

function PublishCard({ settings, onChange }: CardProps) {
  const action = useAction();
  const host =
    settings.domains.find((d) => d.isPrimary)?.hostname ??
    settings.domains[0]?.hostname;
  const ready = settings.checklist.business && settings.checklist.payments;

  return (
    <div className="card">
      <div className="row">
        <div style={{ flex: 1 }}>
          <h2 style={{ marginBottom: 4 }}>
            {settings.published
              ? 'Your store is open'
              : 'Your store is not open yet'}
          </h2>
          <div className="muted small">
            {host && (
              <a href={storeUrl(host)} target="_blank" rel="noreferrer">
                {host}
              </a>
            )}
            {!settings.published &&
              !ready &&
              ' · Add your business details and connect payments first.'}
          </div>
        </div>
        {settings.published ? (
          <button
            className="btn btn-secondary"
            disabled={action.busy}
            onClick={() =>
              action.run(async () =>
                onChange(
                  await api<Settings>('/admin/unpublish', { method: 'POST' })
                )
              )
            }
          >
            Close store
          </button>
        ) : (
          <button
            className="btn"
            disabled={action.busy || !ready}
            onClick={() =>
              action.run(
                async () =>
                  onChange(
                    await api<Settings>('/admin/publish', { method: 'POST' })
                  ),
                'Your store is open!'
              )
            }
          >
            Open store
          </button>
        )}
      </div>
      <div style={{ marginTop: 12 }}></div>
    </div>
  );
}

function BusinessCard({ settings, onChange }: CardProps) {
  const action = useAction();
  const [f, setF] = useState({
    name: settings.name,
    legalName: settings.legalName ?? '',
    gstin: settings.gstin ?? '',
    stateCode: settings.stateCode ?? '',
    supportEmail: settings.supportEmail ?? '',
    supportPhone: settings.supportPhone ?? '',
    line1: settings.address?.line1 ?? '',
    line2: settings.address?.line2 ?? '',
    city: settings.address?.city ?? '',
    pincode: settings.address?.pincode ?? '',
  });
  const set =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF({ ...f, [k]: e.target.value });

  // A GSTIN starts with the state code: fill the state in for them.
  useEffect(() => {
    const code = f.gstin.slice(0, 2);
    if (f.gstin.length >= 2 && INDIAN_STATES[code] && !f.stateCode)
      setF((x) => ({ ...x, stateCode: code }));
  }, [f.gstin, f.stateCode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const hasAddress = f.line1 && f.city && f.pincode && f.stateCode;
    await action.run(async () => {
      const next = await api<Settings>('/admin/settings', {
        method: 'PUT',
        body: {
          name: f.name,
          legalName: f.legalName || null,
          gstin: f.gstin,
          stateCode: f.stateCode || null,
          supportEmail: f.supportEmail,
          supportPhone: f.supportPhone || null,
          address: hasAddress
            ? {
                line1: f.line1,
                line2: f.line2 || undefined,
                city: f.city,
                stateCode: f.stateCode,
                pincode: f.pincode,
              }
            : null,
        },
      });
      onChange(next);
    }, 'Business details saved.');
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Business details</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        Shown on invoices. Your state decides whether orders get CGST + SGST or
        IGST.
      </p>
      <div className="grid-2">
        <label className="field">
          <span>Store name</span>
          <input
            className="input"
            required
            value={f.name}
            onChange={set('name')}
          />
        </label>
        <label className="field">
          <span>Legal business name</span>
          <input
            className="input"
            value={f.legalName}
            onChange={set('legalName')}
          />
        </label>
        <label className="field">
          <span>GSTIN (optional)</span>
          <input
            className="input"
            value={f.gstin}
            onChange={(e) =>
              setF({ ...f, gstin: e.target.value.toUpperCase() })
            }
            maxLength={15}
          />
          <small>Leave empty if you aren&apos;t GST-registered.</small>
        </label>
        <label className="field">
          <span>State</span>
          <select
            className="select"
            required
            value={f.stateCode}
            onChange={set('stateCode')}
          >
            <option value="">Choose a state</option>
            {STATES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Support email</span>
          <input
            className="input"
            type="email"
            value={f.supportEmail}
            onChange={set('supportEmail')}
          />
        </label>
        <label className="field">
          <span>Support phone</span>
          <input
            className="input"
            value={f.supportPhone}
            onChange={set('supportPhone')}
          />
        </label>
      </div>
      <label className="field">
        <span>Business address</span>
        <input
          className="input"
          placeholder="Address line 1"
          value={f.line1}
          onChange={set('line1')}
        />
      </label>
      <div className="grid-3">
        <label className="field">
          <span className="sr-only">Address line 2</span>
          <input
            className="input"
            placeholder="Line 2 (optional)"
            value={f.line2}
            onChange={set('line2')}
          />
        </label>
        <label className="field">
          <span className="sr-only">City</span>
          <input
            className="input"
            placeholder="City"
            value={f.city}
            onChange={set('city')}
          />
        </label>
        <label className="field">
          <span className="sr-only">PIN code</span>
          <input
            className="input"
            placeholder="PIN code"
            inputMode="numeric"
            value={f.pincode}
            onChange={set('pincode')}
          />
        </label>
      </div>
      <button className="btn" disabled={action.busy}>
        Save details
      </button>
    </form>
  );
}

function PaymentsCard({ settings, onChange }: CardProps) {
  const action = useAction();
  const confirm = useConfirm();
  const [f, setF] = useState({ keyId: '', keySecret: '', webhookSecret: '' });
  const [editing, setEditing] = useState(!settings.payment);
  const p = settings.payment;
  const webhookUrl =
    typeof window === 'undefined' || !p
      ? ''
      : `${window.location.origin}/api${p.webhookUrl}`;

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    const ok = await action.run(async () => {
      onChange(
        await api<Settings>('/admin/payments', {
          method: 'PUT',
          body: { provider: 'razorpay', ...f },
        })
      );
    }, 'Razorpay connected.');
    if (ok) {
      setEditing(false);
      setF({ keyId: '', keySecret: '', webhookSecret: '' });
    }
  }

  async function useMock() {
    const ok = await action.run(async () => {
      onChange(
        await api<Settings>('/admin/payments', {
          method: 'PUT',
          body: { provider: 'mock' },
        })
      );
    }, 'Test payments turned on.');
    if (ok) setEditing(false);
  }

  async function disconnect() {
    if (
      !(await confirm({
        title: 'Disconnect payments?',
        body: 'Your store closes until you connect again.',
        confirm: 'Disconnect',
        danger: true,
      }))
    )
      return;
    const ok = await action.run(
      async () =>
        onChange(await api<Settings>('/admin/payments', { method: 'DELETE' })),
      'Disconnected.'
    );
    if (ok) setEditing(true);
  }

  return (
    <div className="card">
      <h2>Payments</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        Customers pay straight into your own Razorpay account. We never hold
        your money.
      </p>
      {p && !editing && (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <span style={{ flex: 1 }}>
              <strong>
                {p.provider === 'mock'
                  ? 'Test payments (no real money)'
                  : 'Razorpay'}
              </strong>{' '}
              <StatusBadge
                tone={p.mode === 'live' ? 'success' : 'warning'}
                label={p.mode}
              />
              {p.provider === 'razorpay' && (
                <div className="muted small">
                  Key {p.keyId}
                  {p.mode === 'test' ? ' · test mode, no real money' : ''}
                  {p.accountId ? ` · account ${p.accountId}` : ''}
                </div>
              )}
            </span>
            <button
              className="btn btn-secondary btn-small"
              onClick={() => setEditing(true)}
            >
              Change
            </button>
            <button className="btn btn-danger btn-small" onClick={disconnect}>
              Disconnect
            </button>
          </div>
          {p.warnings.map((w) => (
            <div key={w} className="alert alert-error small">
              {w}
            </div>
          ))}
          {p.provider === 'razorpay' && (
            <div className="alert alert-info small">
              In your Razorpay dashboard ({p.mode} mode), add a webhook to{' '}
              <code>{webhookUrl}</code> with the events{' '}
              <code>payment.authorized</code>, <code>payment.captured</code>,{' '}
              <code>payment.failed</code>, <code>order.paid</code>,{' '}
              <code>refund.processed</code> and <code>refund.failed</code>,
              using the same webhook secret you entered here. Keep payment
              capture on automatic (Account &amp; Settings → Payment capture);
              payments left authorised are captured for you when they match the
              order.
            </div>
          )}
        </>
      )}
      {editing && (
        <form onSubmit={connect}>
          <div className="grid-3">
            <label className="field">
              <span>Key ID</span>
              <input
                className="input"
                required
                placeholder="rzp_test_…"
                value={f.keyId}
                onChange={(e) => setF({ ...f, keyId: e.target.value.trim() })}
              />
            </label>
            <label className="field">
              <span>Key secret</span>
              <input
                className="input"
                type="password"
                required
                value={f.keySecret}
                onChange={(e) => setF({ ...f, keySecret: e.target.value })}
                autoComplete="off"
              />
            </label>
            <label className="field">
              <span>Webhook secret</span>
              <input
                className="input"
                type="password"
                required
                value={f.webhookSecret}
                onChange={(e) => setF({ ...f, webhookSecret: e.target.value })}
                autoComplete="off"
              />
              <small>
                You choose this when adding the webhook in Razorpay.
              </small>
            </label>
          </div>
          <div className="row">
            <button className="btn" disabled={action.busy}>
              Connect Razorpay
            </button>
            {p && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            )}
            <span className="spacer" />
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={useMock}
              disabled={action.busy}
            >
              Use test payments instead
            </button>
          </div>
          <p className="muted small">
            Keys are in Razorpay → Account &amp; Settings → API keys. The secret
            is stored encrypted and never shown again.
          </p>
        </form>
      )}
    </div>
  );
}

function ShippingCard({ settings, onChange }: CardProps) {
  const action = useAction();
  const rate = (zone: 'same_state' | 'rest_of_india') =>
    settings.shippingRates.find((r) => r.zone === zone);
  const [f, setF] = useState({
    sameRate: paiseToRupees(rate('same_state')?.rate ?? 0),
    sameFree: paiseToRupees(rate('same_state')?.freeAbove),
    restRate: paiseToRupees(rate('rest_of_india')?.rate ?? 0),
    restFree: paiseToRupees(rate('rest_of_india')?.freeAbove),
  });
  const stateName = settings.stateCode
    ? INDIAN_STATES[settings.stateCode]
    : 'your state';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      const body = {
        same_state: {
          rate: rupeesToPaise(f.sameRate),
          freeAbove: f.sameFree ? rupeesToPaise(f.sameFree) : null,
        },
        rest_of_india: {
          rate: rupeesToPaise(f.restRate),
          freeAbove: f.restFree ? rupeesToPaise(f.restFree) : null,
        },
      };
      onChange(
        await api<Settings>('/admin/shipping-rates', { method: 'PUT', body })
      );
    }, 'Shipping rates saved.');
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Shipping</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        A flat rate per order. Downloads never pay shipping.
      </p>
      <div className="grid-2">
        <div>
          <strong className="small">Within {stateName}</strong>
          <label className="field">
            <span>Rate ₹</span>
            <input
              className="input"
              inputMode="decimal"
              value={f.sameRate}
              onChange={(e) => setF({ ...f, sameRate: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Free above ₹</span>
            <input
              className="input"
              inputMode="decimal"
              placeholder="never free"
              value={f.sameFree}
              onChange={(e) => setF({ ...f, sameFree: e.target.value })}
            />
          </label>
        </div>
        <div>
          <strong className="small">Rest of India</strong>
          <label className="field">
            <span>Rate ₹</span>
            <input
              className="input"
              inputMode="decimal"
              value={f.restRate}
              onChange={(e) => setF({ ...f, restRate: e.target.value })}
            />
          </label>
          <label className="field">
            <span>Free above ₹</span>
            <input
              className="input"
              inputMode="decimal"
              placeholder="never free"
              value={f.restFree}
              onChange={(e) => setF({ ...f, restFree: e.target.value })}
            />
          </label>
        </div>
      </div>
      <p className="muted small">
        Example: an order of {money(150000)} ships for{' '}
        {f.sameFree && rupeesToPaise(f.sameFree) <= 150000
          ? 'free'
          : money(rupeesToPaise(f.sameRate))}{' '}
        within {stateName}.
      </p>
      <button className="btn" disabled={action.busy}>
        Save shipping
      </button>
    </form>
  );
}

function CodCard({ settings, onChange }: CardProps) {
  const action = useAction();
  const c = settings.cod;
  const [f, setF] = useState({
    enabled: c.enabled,
    fee: paiseToRupees(c.fee),
    minOrder: paiseToRupees(c.minOrder),
    maxOrder: paiseToRupees(c.maxOrder),
    allStates: c.states === null,
    states: c.states ?? [],
    requireConfirmation: c.requireConfirmation,
    autoCancelHours: String(c.autoCancelHours),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      const body: CodSettings = {
        enabled: f.enabled,
        fee: rupeesToPaise(f.fee),
        minOrder: f.minOrder ? rupeesToPaise(f.minOrder) : null,
        maxOrder: f.maxOrder ? rupeesToPaise(f.maxOrder) : null,
        states: f.allStates ? null : f.states,
        requireConfirmation: f.requireConfirmation,
        autoCancelHours: Number(f.autoCancelHours) || 48,
      };
      onChange(await api<Settings>('/admin/cod', { method: 'PUT', body }));
    }, 'Cash on delivery settings saved.');
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Cash on delivery</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        Shoppers pay the courier in cash. You collect it through your courier
        and mark the order delivered. Downloads are always prepaid, and you can
        switch COD off for single products.
      </p>
      <label className="row small" style={{ marginBottom: 12 }}>
        <input
          type="checkbox"
          checked={f.enabled}
          onChange={(e) => setF({ ...f, enabled: e.target.checked })}
        />
        Offer cash on delivery
      </label>
      {f.enabled && (
        <>
          <div className="grid-2">
            <label className="field">
              <span>COD fee ₹</span>
              <input
                className="input"
                inputMode="decimal"
                value={f.fee}
                onChange={(e) => setF({ ...f, fee: e.target.value })}
              />
              <small>Added to the order total. 0 for none.</small>
            </label>
            <label className="field">
              <span>Cancel unconfirmed orders after (hours)</span>
              <input
                className="input"
                inputMode="numeric"
                disabled={!f.requireConfirmation}
                value={f.autoCancelHours}
                onChange={(e) =>
                  setF({ ...f, autoCancelHours: e.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Minimum order ₹</span>
              <input
                className="input"
                inputMode="decimal"
                placeholder="no minimum"
                value={f.minOrder}
                onChange={(e) => setF({ ...f, minOrder: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Maximum order ₹</span>
              <input
                className="input"
                inputMode="decimal"
                placeholder="no maximum"
                value={f.maxOrder}
                onChange={(e) => setF({ ...f, maxOrder: e.target.value })}
              />
              <small>Large COD orders are the ones most often refused.</small>
            </label>
          </div>
          <label className="row small" style={{ marginBottom: 6 }}>
            <input
              type="checkbox"
              checked={f.requireConfirmation}
              onChange={(e) =>
                setF({ ...f, requireConfirmation: e.target.checked })
              }
            />
            Ask shoppers to confirm COD orders before you ship
          </label>
          <p className="muted small" style={{ marginTop: 0 }}>
            They get an email with a confirm button; you can also confirm after
            a phone call. Confirming first cuts down on returned parcels.
          </p>
          <label className="row small" style={{ marginBottom: 6 }}>
            <input
              type="checkbox"
              checked={f.allStates}
              onChange={(e) => setF({ ...f, allStates: e.target.checked })}
            />
            Deliver COD anywhere in India
          </label>
          {!f.allStates && (
            <div className="state-picks">
              {STATES.map(([code, name]) => (
                <label key={code} className="row small">
                  <input
                    type="checkbox"
                    checked={f.states.includes(code)}
                    onChange={(e) =>
                      setF({
                        ...f,
                        states: e.target.checked
                          ? [...f.states, code]
                          : f.states.filter((s) => s !== code),
                      })
                    }
                  />
                  {name}
                </label>
              ))}
            </div>
          )}
        </>
      )}
      <button className="btn" disabled={action.busy} style={{ marginTop: 12 }}>
        Save COD
      </button>
    </form>
  );
}

function ReturnsCard({ settings, onChange }: CardProps) {
  const action = useAction();
  const [policy, setPolicy] = useState(settings.returns);
  const preset = presetOf(policy);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      onChange(
        await api<Settings>('/admin/returns', { method: 'PUT', body: policy })
      );
    }, 'Returns policy saved.');
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Returns and exchanges</h2>
      <p className="muted small" style={{ marginTop: -8 }}>
        The store-wide policy; any product can override it. Days count from
        delivery. Orders keep the policy they were sold with.
      </p>
      <label className="field">
        <span>Policy</span>
        <select
          className="select"
          value={preset}
          onChange={(e) =>
            setPolicy({
              ...withPreset(policy, e.target.value as PolicyPreset),
              assumeDeliveredAfterDays: policy.assumeDeliveredAfterDays,
            })
          }
        >
          {(Object.keys(PRESET_LABELS) as PolicyPreset[]).map((p) => (
            <option key={p} value={p}>
              {PRESET_LABELS[p]}
            </option>
          ))}
        </select>
      </label>
      <PolicyDetails
        value={policy}
        onChange={(p) => setPolicy({ ...policy, ...p })}
      />
      {preset !== 'final' && (
        <label className="field">
          <span>Treat as delivered after (days from shipping)</span>
          <input
            className="input"
            inputMode="numeric"
            style={{ maxWidth: 120 }}
            value={policy.assumeDeliveredAfterDays}
            onChange={(e) =>
              setPolicy({
                ...policy,
                assumeDeliveredAfterDays: Math.max(
                  1,
                  Math.min(60, Number(e.target.value) || 1)
                ),
              })
            }
          />
          <small>
            Used when you don&apos;t mark an order delivered, so return windows
            still close.
          </small>
        </label>
      )}
      <button className="btn" disabled={action.busy}>
        Save returns policy
      </button>
    </form>
  );
}
