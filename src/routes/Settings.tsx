/**
 * Auto-pay limit (L6) and per-site daily budget (L7) for this browser, plus the sites Penny trusts or muted.
 * Both limits are client-side checks in decide(), on top of the on-chain daily cap, and apply to the next
 * payment. The site budget is stored on this browser's device record too, because decide() reads it there.
 *
 * Roadmap: R5.10 · Req: L6, L7
 */
import { DEFAULTS, formatUsdc, type DeviceKey, type SiteRule } from '@penny/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../app-context.js';
import { Link } from '../components/Link.js';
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
      (await platform.store.devices.list()).find((d) => d.surface === 'web' && !d.revoked) ?? null,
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
      <Page title="Settings">
        <p>
          Set up this browser first.{' '}
          <Link href="/onboard" className="underline">
            Create or connect a wallet
          </Link>
        </p>
      </Page>
    );
  }
  if (form === null || device.data === undefined) return <Page title="Settings">{null}</Page>;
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
    <Page title="Settings">
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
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
        <p className="text-sm text-stone-600">
          Your daily limit for this browser is {formatUsdc(cap)} USDC. That one is enforced on-chain
          by your wallet and can't be raised here.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-lg bg-orange-700 px-4 py-2 font-medium text-white disabled:opacity-60"
          >
            Save
          </button>
          {saved && (
            <span role="status" className="text-sm text-emerald-800">
              Saved. Applies to the next payment.
            </span>
          )}
          {save.isError && (
            <span role="alert" className="text-sm text-red-800">
              Couldn't save on this device.
            </span>
          )}
        </div>
      </form>

      <section aria-labelledby="sites-h" className="space-y-2">
        <h2 id="sites-h" className="font-medium">
          Sites
        </h2>
        {listed.length === 0 ? (
          <p className="text-sm text-stone-500">No trusted or muted sites.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {listed.map((s) => {
              const muted = (s.mutedUntil ?? 0) > now;
              return (
                <li key={s.origin} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{new URL(s.origin).host}</p>
                    <p className="text-xs text-stone-500">
                      {muted
                        ? `Muted until ${new Date(s.mutedUntil ?? 0).toLocaleTimeString()}`
                        : `Trusted until ${new Date(s.trustedUntil ?? 0).toLocaleDateString()}`}
                    </p>
                  </div>
                  <button type="button" onClick={() => forget.mutate(s)} className="underline">
                    {muted ? 'Unmute' : 'Stop trusting'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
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
    <div className="space-y-1">
      <label htmlFor={props.id} className="block font-medium">
        {props.label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={props.id}
          inputMode="decimal"
          autoComplete="off"
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          aria-describedby={props.error === undefined ? hintId : `${errId} ${hintId}`}
          aria-invalid={props.error !== undefined}
          className="w-32 rounded-lg border border-stone-300 px-3 py-2 tabular-nums"
        />
        <span className="text-stone-500">USDC</span>
      </div>
      {props.error !== undefined && (
        <p id={errId} className="text-sm text-red-800">
          {props.error}
        </p>
      )}
      <p id={hintId} className="text-xs text-stone-500">
        {props.hint}
      </p>
    </div>
  );
}
