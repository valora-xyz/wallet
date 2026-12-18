# Valora Mobile App

> [!IMPORTANT]
> **This repository is deprecated.** The Valora app moved to the
> [wallet-stack](https://github.com/valora-xyz/wallet-stack) monorepo as
> [`apps/valora`](https://github.com/valora-xyz/wallet-stack/tree/main/apps/valora).
> Open new pull requests and issues there. Nightly and store builds come from wallet-stack.

![Checks](https://github.com/valora-xyz/wallet/actions/workflows/check.yml/badge.svg)
![E2E](https://github.com/valora-xyz/wallet/actions/workflows/e2e-main.yml/badge.svg)
[![Codecov](https://img.shields.io/codecov/c/github/valora-xyz/wallet)](https://codecov.io/gh/valora-xyz/wallet)
[![GitHub contributors](https://img.shields.io/github/contributors/valora-xyz/wallet)](https://github.com/valora-xyz/wallet/graphs/contributors)
[![GitHub commit activity](https://img.shields.io/github/commit-activity/w/valora-xyz/wallet)](https://github.com/valora-xyz/wallet/graphs/contributors)
[![GitHub Stars](https://img.shields.io/github/stars/valora-xyz/wallet.svg)](https://github.com/valora-xyz/wallet/stargazers)
![GitHub repo size](https://img.shields.io/github/repo-size/valora-xyz/wallet)
[![GitHub](https://img.shields.io/github/license/valora-xyz/wallet?color=blue)](https://github.com/valora-xyz/wallet/blob/master/LICENSE)

Valora is a mobile wallet focused on making global peer-to-peer
payments simple and accessible to anyone. It supports the Celo
Identity Protocol which allows users to verify their phone number and
send payments to their contacts.

## Integrate with Valora

Connect your Dapp to Valora using [WalletConnect](./docs/connecting-dapps.md).

See also [deeplinks.md](./docs/deeplinks.md) for integrating with Valora using deep links.

## Build Valora Locally

To setup Valora locally, follow [setup instructions](./WALLET.md).

### Dev Account Auto-Setup

To skip the Welcome onboarding flow during local development (`__DEV__`), set both of these optional variables in your local `.env` (see [.env.example](./.env.example)) and restart Metro with `--clear`:

```bash
EXPO_PUBLIC_DEV_MNEMONIC="<12_OR_24_WORD_BIP39_MNEMONIC>"
EXPO_PUBLIC_DEV_PIN=<6_DIGIT_PIN>
```

- Only runs in development builds (`__DEV__`) when no account is set up yet on the device.
- Requires a valid 12- or 24-word BIP-39 mnemonic (e.g. generated via `cast wallet new-mnemonic --words 12`) and a valid 6-digit PIN (not a blocklisted PIN such as `000000`, `111111`, or `123456`).
- Shows a toast and debug log when the account is loaded from `.env`.
- If an account is already stored on the device, it is left untouched; if `EXPO_PUBLIC_DEV_MNEMONIC` derives a different address than the stored account, a warning toast and log are shown.

## Repo Structure

The repository follows the default React Native Android and iOS app structure.

Code owners can be found in [.github/CODEOWNERS](.github/CODEOWNERS).

## Releases

This repository is configured to build and upload the nightly releases automatically. The production release process has to be started manually by running a dedicated workflow. See [RELEASES.md](./RELEASES.md) to learn more.

## Contributing

We welcome contributions in the form of Issues and PRs. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first!

## Community

Have questions or need help? Join our [Discord Community](https://discord.com/invite/J5XMtMkwC4).
