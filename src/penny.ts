/**
 * The PWA's passkey wallet: the ONLY place the passkey is used (Decision.md D11). Built lazily, on the first
 * create or connect, so loading the app never touches WebAuthn.
 *
 * Roadmap: R5.03, R5.04, R5.05, R5.14 · Design: Decision.md D11, D24, D26
 */
import {
  createKitStorage,
  createPasskeyKit,
  createPasskeyWallet,
  createPenny,
  rpcChainIo,
  type PasskeyWallet,
  type Penny,
  type PennyConfig,
  type Platform,
} from '@penny/core';

let wallet: PasskeyWallet | undefined;
let penny: Penny | undefined;

/** The payment pipeline and chain reads (no passkey: payments use the device key, D12). */
export function getPenny(config: PennyConfig, platform: Platform): Penny {
  penny ??= createPenny(
    platform,
    config,
    rpcChainIo(config, {
      walletContractId: async () => (await platform.store.wallet.get())?.contractId,
    }),
  );
  return penny;
}

export function passkeyWallet(config: PennyConfig, platform: Platform): PasskeyWallet {
  if (wallet === undefined) {
    // One credential store, shared by the kit and the wallet handoff (D26).
    const kitStorage = createKitStorage();
    wallet = createPasskeyWallet({
      // The passkey is bound to the host the PWA is served from (rpId) and checked against its origin.
      kit: createPasskeyKit(config, {
        rpId: window.location.hostname,
        origin: window.location.origin,
        storage: kitStorage,
      }),
      kitStorage,
      store: platform.store,
      keyStore: platform.keyStore,
      config,
      now: platform.now,
    });
  }
  return wallet;
}
