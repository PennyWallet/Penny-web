/**
 * Picks the PUBLIC Penny config out of an env record, for the browser bundle. Allowlist, not denylist:
 * only keys core's config schema knows reach the PWA, so the relayer key and every merchant, faucet and
 * facilitator secret in the same .env can never be bundled (Constraints.md: secrets stay in merchants).
 *
 * Roadmap: R5.01
 */
export const PUBLIC_CONFIG_KEYS = [
  'NETWORK',
  'RPC_URL',
  'HORIZON_URL',
  'INDEXER_URL',
  'USDC_SAC',
  'USDC_ISSUER',
  'ACCOUNT_WASM_HASH',
  'WEBAUTHN_VERIFIER',
  'ED25519_VERIFIER',
  'SPENDING_LIMIT_POLICY',
  'SITE_BUDGET_POLICY',
  'RELAYER_URL',
  'PWA_ORIGIN',
  'MERCHANTS_ORIGIN',
  'EXTENSION_ID',
] as const;

export type PublicEnv = Partial<Record<(typeof PUBLIC_CONFIG_KEYS)[number], string>>;

/** Later sources win; empty values don't override (an empty .env line keeps the .env.example default). */
export function publicEnv(...sources: Record<string, string | undefined>[]): PublicEnv {
  const out: PublicEnv = {};
  for (const source of sources) {
    for (const key of PUBLIC_CONFIG_KEYS) {
      const value = source[key];
      if (value !== undefined && value !== '') out[key] = value;
    }
  }
  return out;
}
