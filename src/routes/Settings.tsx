/**
 * Auto-pay limit (L6) and per-site daily budget (L7) for this browser, plus the sites Penny trusts or muted.
 * Both limits are client-side checks in decide(), on top of the on-chain daily cap, and apply to the next
 * payment. The site budget is stored on this browser's device record too, because decide() reads it there.
 *
 * Roadmap: R5.10 · Req: L6, L7
 */
import { activeDevice, DEFAULTS, formatUsdc, type DeviceKey, type SiteRule } from '@penny/core';
import { Money } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../app-context.js';
import { Access } from '../components/Access.js';
import { Loading, Skeleton } from '../components/Feedback.js';
import { Link } from '../components/Link.js';
import { OpenElsewhere } from '../components/OpenElsewhere.js';
import { Page } from '../components/Page.js';
import { checkSettings, type SettingsInput } from '../lib/settings-form.js';

export function Settings() {
  const { platform } = useApp();
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: ['settings'],
    queryFn: () => platform.store.settings.get(),
  });
  const device = useQuery({
    queryKey: ['devices', 'web'],
    queryFn: async (): Promise<DeviceKey | null> =>
      (await activeDevice(platform.store, 'web')) ?? null,
  });
  // A wallet made here can be handed to another browser even before this browser has its own key (D26).
  const hasWallet = useQuery({
    queryKey: ['wallet', 'exists'],
    queryFn: async () => (await platform.store.wallet.get()) !== undefined,
  });
  const sites = useQuery({
    queryKey: ['siteRules'],
    queryFn: () => platform.store.siteRules.list(),
  });

  const [form, setForm] = useState<SettingsInput | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof SettingsInput, string>>>({});
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (form === null && settings.data !== undefined && device.data !== undefined) {
      setForm({
        autoPayLimit: formatUsdc(settings.data.autoPayLimit),
        siteBudget: formatUsdc(
          device.data?.siteBudgetPerDay ?? settings.data.defaultSiteBudgetPerDay,
        ),
      });
    }
  }, [form, settings.data, device.data]);

  const save = useMutation({
    mutationFn: async (v: { autoPayLimit: bigint; siteBudget: bigint }) => {
      const current = await platform.store.settings.get();
      await platform.store.settings.set({
        ...current,
        autoPayLimit: v.autoPayLimit,
        defaultSiteBudgetPerDay: v.siteBudget,
      });
      if (device.data)
        await platform.store.devices.put({ ...device.data, siteBudgetPerDay: v.siteBudget });
    },
    onSuccess: () => {
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      void queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  const forget = useMutation({
    mutationFn: (rule: SiteRule) =>
      platform.store.siteRules.put({
        origin: rule.origin,
        trusted: false,
        rejectCount: 0,
        updatedAt: Date.now(),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['siteRules'] }),
  });

  if (device.data === null) {
    return (
      <Page title="Settings" lead="Set up this browser first: these limits belong to its key.">
        <Link href="/onboard" className="btn btn-primary no-underline">
          Create or connect a wallet
        </Link>
        {hasWallet.data === true && (
          <>
            <Access />
            <OpenElsewhere />
          </>
        )}
      </Page>
    );
  }
  if (form === null || device.data === undefined) {
    return (
      <Page title="Settings">
        <Loading label="Reading your settings…">
          <div className="card space-y-5 p-5 sm:p-6">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-11 w-40" />
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-11 w-40" />
          </div>
        </Loading>
      </Page>
    );
  }
  const cap = device.data.capPerPeriod;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const r = checkSettings(form, cap);
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    setErrors({});
    save.mutate({ autoPayLimit: r.autoPayLimit, siteBudget: r.siteBudget });
  };

  const now = Date.now();
  const listed = (sites.data ?? []).filter(
    (s) => (s.trusted && (s.trustedUntil ?? 0) > now) || (s.mutedUntil ?? 0) > now,
  );

  return (
    <Page
      title="Settings"
      lead="Limits for payments from this browser. They apply to the next payment."
    >
      <form onSubmit={onSubmit} className="card" noValidate>
        <div className="space-y-6 p-5 sm:p-6">
          <Field
            id="autopay"
            label="Pay without asking up to"
            hint={`For sites you trust. 0 means always ask. Default ${formatUsdc(DEFAULTS.autoPayLimit)} USDC.`}
            value={form.autoPayLimit}
            error={errors.autoPayLimit}
            onChange={(v) => setForm({ ...form, autoPayLimit: v })}
          />
          <Field
            id="sitebudget"
            label="Most one site can take per day"
            hint={`Checked by Penny on this browser. Default ${formatUsdc(DEFAULTS.siteBudgetPerDay)} USDC.`}
            value={form.siteBudget}
            error={errors.siteBudget}
            onChange={(v) => setForm({ ...form, siteBudget: v })}
          />
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-rule px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink">Daily limit for this browser</p>
            <p className="text-fine text-ink-3">
              Enforced on-chain by your wallet; it can't be raised here.
            </p>
          </div>
          <p className="figure shrink-0 text-lead text-ink">
            <Money value={formatUsdc(cap)} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule px-5 py-4 sm:px-6">
          <button type="submit" disabled={save.isPending} className="btn btn-primary">
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
          {saved && (
            <span role="status" className="animate-swap text-fine text-positive">
              Saved. Applies to the next payment.
            </span>
          )}
          {save.isError && (
            <span role="alert" className="animate-swap text-fine text-danger">
              Couldn't save on this device.
            </span>
          )}
        </div>
      </form>

      <section aria-labelledby="sites-h" className="card">
        <div className="px-5 pt-4 sm:px-6">
          <h2 id="sites-h" className="text-body font-semibold text-ink">
            Sites
          </h2>
          <p className="text-fine text-ink-3">Sites you trust for 30 days, or muted for an hour.</p>
        </div>
        {listed.length === 0 ? (
          <p className="px-5 pt-2 pb-5 text-fine text-ink-3 sm:px-6">No trusted or muted sites.</p>
        ) : (
          <ul className="ledger stagger mt-1 px-5 pb-1 sm:px-6">
            {listed.map((s) => {
              const muted = (s.mutedUntil ?? 0) > now;
              return (
                <li key={s.origin} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-ink">
                      {new URL(s.origin).host}
                    </p>
                    <p className="flex items-center gap-1.5 text-fine text-ink-3">
                      <span
                        aria-hidden="true"
                        className={`size-1.5 rotate-45 ${muted ? 'border border-ink-3' : 'bg-positive'}`}
                      />
                      {muted
                        ? `Muted until ${new Date(s.mutedUntil ?? 0).toLocaleTimeString()}`
                        : `Trusted until ${new Date(s.trustedUntil ?? 0).toLocaleDateString()}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => forget.mutate(s)}
                    className="btn btn-quiet -mr-2 shrink-0 text-fine"
                  >
                    {muted ? 'Unmute' : 'Stop trusting'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Access />
      <OpenElsewhere />
    </Page>
  );
}

function Field(props: {
  id: string;
  label: string;
  hint: string;
  value: string;
  error: string | undefined;
  onChange(v: string): void;
}) {
  const hintId = `${props.id}-hint`;
  const errId = `${props.id}-err`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={props.id} className="block text-body font-semibold text-ink">
        {props.label}
      </label>
      <div className="relative w-44">
        <input
          id={props.id}
          inputMode="decimal"
          autoComplete="off"
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          aria-describedby={props.error === undefined ? hintId : `${errId} ${hintId}`}
          aria-invalid={props.error !== undefined}
          className="field pr-14 font-display text-lead tabular-nums"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-label font-semibold tracking-[0.08em] text-ink-3">
          USDC
        </span>
      </div>
      {props.error !== undefined && (
        <p id={errId} className="animate-swap text-fine text-danger">
          {props.error}
        </p>
      )}
      <p id={hintId} className="text-fine text-ink-3">
        {props.hint}
      </p>
    </div>
  );
}
