# penny-web

The web app of [Penny](https://github.com/PennyWallet/Penny), a wallet that pays HTTP **402 Payment Required** requests (x402 and MPP) in USDC on **Stellar testnet**. It creates the wallet, holds the passkey, and is where you add and remove devices. It installs on a phone like an app.

**Live (testnet):** https://penny-wallet-app.vercel.app

| Page        | What it does                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------- |
| `/onboard`  | Create a wallet with a passkey, or open one you already have                                 |
| `/`         | Balance, what's left today, test funds, recent payments                                      |
| `/pay?url=` | Pay a link: shows the site, the amount and who gets paid, then the content                   |
| `/approve`  | Pair a terminal or the extension: compare the code, approve with your passkey                |
| `/devices`  | Devices that can pay, what each has spent today, and removing them                           |
| `/history`  | Payments made from this browser                                                              |
| `/settings` | Limits, who can use the wallet, a backup passkey, and a link or QR code to open it elsewhere |

## Good to know

- **The passkey is used only here**, to create the wallet and to add or remove devices. Payments use this browser's own key, up to 5 USDC a day, enforced on-chain.
- **A shop must allow calls from other websites (CORS)** or this app can't pay it. The [seller guide](https://github.com/PennyWallet/Penny/blob/main/docs/accept-penny.md) has the lines to add. The extension and command line don't need them.
- **Bought pages** open in a locked frame that can't run scripts.
- **No analytics and no server database.** History stays in your browser, though payments on Stellar are public.
- **Passkeys belong to the web address they were made on.** One made on `localhost` doesn't work on the live site.
- Security headers are in `vercel.json` ([Decision D41](https://github.com/PennyWallet/Penny/blob/main/Decision.md)).

## Working on it

This repo is a git submodule of the hub, mounted at `apps/web/`. It can't be built on its own: it needs the hub's workspace, lockfile and settings.

```bash
git clone --recurse-submodules https://github.com/PennyWallet/Penny.git
cd Penny
pnpm install
pnpm run setup   # testnet accounts and .env, a minute or two
pnpm demo        # shops on :8787, web app on :5173, and the extension build
```

Tests: `pnpm --filter @penny/web test`. Only this app: `pnpm --filter @penny/web dev`; wallet and payment steps also need the shops running.

Before you open a pull request, run `pnpm typecheck && pnpm lint && pnpm test` in the hub. Commit messages here must name a [roadmap](https://github.com/PennyWallet/Penny/blob/main/ROADMAP.md) task ID, such as `R5.03`. The rules for people and AI agents are in the hub: [CONTRIBUTING](https://github.com/PennyWallet/Penny/blob/main/CONTRIBUTING.md), [AGENTS](https://github.com/PennyWallet/Penny/blob/main/AGENTS.md) and [Constraints](https://github.com/PennyWallet/Penny/blob/main/Constraints.md).

**Testnet only, and unaudited.** Never commit secrets.

## Licence

MIT, see [LICENSE](LICENSE).
