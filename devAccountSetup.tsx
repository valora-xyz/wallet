/* eslint-disable @typescript-eslint/no-require-imports */
// TODO: Move dev account auto-setup into wallet-stack (e.g. as a dev-only option
// in createApp()) so this repo doesn't need to lazily import wallet-stack internals.
import React, { useEffect, useState } from 'react'
import Toast from 'react-native-simple-toast'

const TAG = 'devAccountSetup'

// NavigationService.ensureNavigator retries 10x at 200ms (2000ms total).
// If stale keychain accounts existed on startup, wait past that window so
// checkAccountExistenceSaga's queued redirect to StoreWipeRecoveryScreen expires
// before the navigator mounts.
const STALE_NAVIGATOR_TIMEOUT_MS = 2200

interface DevAccountConfig {
  mnemonic?: string
  pin?: string
}

interface DevToastNotice {
  message: string
}

function formatShortAddress(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

// Lazily load wallet-stack internals only after createApp() has initialized
// Config and AppConfig globals.
function loadWalletStackModules() {
  const accountActions =
    require('wallet-stack/src/account/actions') as typeof import('wallet-stack/src/account/actions')
  const accountReducer =
    require('wallet-stack/src/account/reducer') as typeof import('wallet-stack/src/account/reducer')
  const accountSaga =
    require('wallet-stack/src/account/saga') as typeof import('wallet-stack/src/account/saga')
  const backupUtils =
    require('wallet-stack/src/backup/utils') as typeof import('wallet-stack/src/backup/utils')
  const navigationService =
    require('wallet-stack/src/navigator/NavigationService') as typeof import('wallet-stack/src/navigator/NavigationService')
  const screens =
    require('wallet-stack/src/navigator/Screens') as typeof import('wallet-stack/src/navigator/Screens')
  const onboardingActions =
    require('wallet-stack/src/onboarding/actions') as typeof import('wallet-stack/src/onboarding/actions')
  const authentication =
    require('wallet-stack/src/pincode/authentication') as typeof import('wallet-stack/src/pincode/authentication')
  const passwordCache =
    require('wallet-stack/src/pincode/PasswordCache') as typeof import('wallet-stack/src/pincode/PasswordCache')
  const reduxSagas =
    require('wallet-stack/src/redux/sagas') as typeof import('wallet-stack/src/redux/sagas')
  const reduxStore =
    require('wallet-stack/src/redux/store') as typeof import('wallet-stack/src/redux/store')
  const statsig =
    require('wallet-stack/src/statsig') as typeof import('wallet-stack/src/statsig')
  const accountUtils =
    require('wallet-stack/src/utils/account') as typeof import('wallet-stack/src/utils/account')
  const Logger = (
    require('wallet-stack/src/utils/Logger') as typeof import('wallet-stack/src/utils/Logger')
  ).default
  const sleepModule =
    require('wallet-stack/src/utils/sleep') as typeof import('wallet-stack/src/utils/sleep')
  const web3Contracts =
    require('wallet-stack/src/web3/contracts') as typeof import('wallet-stack/src/web3/contracts')
  const keychainAccountsModule =
    require('wallet-stack/src/web3/KeychainAccounts') as typeof import('wallet-stack/src/web3/KeychainAccounts')
  const web3Saga =
    require('wallet-stack/src/web3/saga') as typeof import('wallet-stack/src/web3/saga')
  const web3Selectors =
    require('wallet-stack/src/web3/selectors') as typeof import('wallet-stack/src/web3/selectors')

  return {
    accountActions,
    accountReducer,
    accountSaga,
    backupUtils,
    navigationService,
    screens,
    onboardingActions,
    authentication,
    passwordCache,
    reduxSagas,
    reduxStore,
    statsig,
    accountUtils,
    Logger,
    sleepModule,
    web3Contracts,
    keychainAccountsModule,
    web3Saga,
    web3Selectors,
  }
}

let setupPromise: Promise<DevToastNotice | null> | null = null
let hasShownToast = false

async function setupDevAccount({
  mnemonic,
  pin,
}: DevAccountConfig): Promise<DevToastNotice | null> {
  if (!__DEV__) {
    return null
  }

  const {
    accountActions,
    accountReducer,
    accountSaga,
    backupUtils,
    screens,
    onboardingActions,
    authentication,
    passwordCache,
    reduxSagas,
    reduxStore,
    statsig,
    accountUtils,
    Logger,
    sleepModule,
    web3Contracts,
    keychainAccountsModule,
    web3Saga,
    web3Selectors,
  } = loadWalletStackModules()

  await reduxSagas.waitUntilSagasFinishLoading()

  const state = reduxStore.store.getState()
  const existingWalletAddress = web3Selectors.walletAddressSelector(state)
  if (existingWalletAddress || state.account.onboardingCompleted) {
    if (existingWalletAddress && mnemonic) {
      const normalizedEnvMnemonic = accountUtils.normalizeMnemonic(mnemonic)
      if (
        backupUtils.isValidBackupPhrase(normalizedEnvMnemonic) &&
        accountUtils.validateMnemonic(normalizedEnvMnemonic)
      ) {
        try {
          const { address: envAddress } =
            await backupUtils.generateKeysFromMnemonic(normalizedEnvMnemonic)
          if (
            envAddress.toLowerCase() !== existingWalletAddress.toLowerCase()
          ) {
            Logger.warn(
              TAG,
              `EXPO_PUBLIC_DEV_MNEMONIC (${envAddress}) differs from active account (${existingWalletAddress}); keeping existing account`,
            )
            return {
              message: `Warning: env account (${formatShortAddress(envAddress)}) differs from active account (${formatShortAddress(existingWalletAddress)})`,
            }
          }
        } catch (error) {
          Logger.warn(
            TAG,
            'Failed to derive address from EXPO_PUBLIC_DEV_MNEMONIC for mismatch check',
            error,
          )
        }
      }
    }

    Logger.debug(TAG, 'Account already set up, skipping dev auto-setup')
    return null
  }

  if (!mnemonic || !pin) {
    Logger.warn(
      TAG,
      'Both EXPO_PUBLIC_DEV_MNEMONIC and EXPO_PUBLIC_DEV_PIN must be set for dev auto-setup',
    )
    return null
  }

  const normalizedMnemonic = accountUtils.normalizeMnemonic(mnemonic)
  if (
    !backupUtils.isValidBackupPhrase(normalizedMnemonic) ||
    !accountUtils.validateMnemonic(normalizedMnemonic)
  ) {
    Logger.warn(
      TAG,
      'EXPO_PUBLIC_DEV_MNEMONIC is not a valid 12- or 24-word BIP-39 mnemonic, skipping dev auto-setup',
    )
    return null
  }

  const trimmedPin = pin.trim()
  if (!authentication.isPinValid(trimmedPin)) {
    Logger.warn(
      TAG,
      'EXPO_PUBLIC_DEV_PIN is not a valid 6-digit PIN, skipping dev auto-setup',
    )
    return null
  }

  Logger.debug(
    TAG,
    'Loaded EXPO_PUBLIC_DEV_MNEMONIC and EXPO_PUBLIC_DEV_PIN from env',
  )

  const startedAt = Date.now()
  let hadStaleKeychainAccounts = false

  try {
    Logger.info(TAG, 'Running dev account auto-setup')

    // On iOS, Keychain entries can survive app deletion while Redux is fresh.
    // Clear any stale accounts so we can cleanly import the dev mnemonic & PIN.
    const keychainAccounts = await web3Contracts.getKeychainAccounts()
    const staleAccounts = keychainAccounts.getAccounts()
    if (staleAccounts.length > 0) {
      hadStaleKeychainAccounts = true
      Logger.info(TAG, 'Clearing stale keychain accounts before dev auto-setup')
      await Promise.all(
        staleAccounts.map((acc) => authentication.removeAccountLocally(acc)),
      )
      await backupUtils.clearStoredMnemonic()
      await keychainAccountsModule.clearStoredAccounts()
      ;(
        keychainAccounts as unknown as {
          loadedAccounts: Map<string, unknown>
        }
      ).loadedAccounts.clear()
    }

    // Mirror the Welcome -> RegulatoryTerms -> PincodeSet -> ImportWallet flow
    reduxStore.store.dispatch(accountActions.chooseRestoreAccount())
    reduxStore.store.dispatch(accountActions.acceptTerms())
    reduxStore.store.dispatch(
      accountActions.setPincodeSuccess(accountReducer.PincodeType.CustomPin),
    )
    passwordCache.setCachedPin(authentication.DEFAULT_CACHE_ACCOUNT, trimmedPin)

    const { privateKey } =
      await backupUtils.generateKeysFromMnemonic(normalizedMnemonic)
    if (!privateKey) {
      throw new Error('Failed to derive private key from dev mnemonic')
    }

    const account = await reduxStore.runSaga(() =>
      web3Saga.assignAccountFromPrivateKey(privateKey, normalizedMnemonic),
    )
    if (!account) {
      throw new Error('Failed to assign account from private key')
    }

    await backupUtils.storeMnemonic(normalizedMnemonic, account)
    reduxStore.store.dispatch(accountActions.setBackupCompleted())

    await reduxStore.runSaga(() => accountSaga.initializeAccountSaga())

    // initializeAccountSaga catches errors internally; verify it stored the signed message
    const signedMessage = await authentication.retrieveSignedMessage()
    if (!signedMessage) {
      throw new Error(
        'Account initialization did not complete (missing signed message)',
      )
    }

    reduxStore.store.dispatch(onboardingActions.onboardingCompleted())
    reduxStore.store.dispatch(
      onboardingActions.updateLastOnboardingScreen(
        screens.Screens.OnboardingSuccessScreen,
      ),
    )
    await statsig.patchUpdateStatsigUser()
    await reduxStore.persistor.flush()

    if (hadStaleKeychainAccounts) {
      const remainingWait =
        STALE_NAVIGATOR_TIMEOUT_MS - (Date.now() - startedAt)
      if (remainingWait > 0) {
        await sleepModule.sleep(remainingWait)
      }
    }

    Logger.debug(
      TAG,
      `Dev account loaded from env and initialized for ${account}`,
    )
    return {
      message: `Dev account loaded from env (${formatShortAddress(account)})`,
    }
  } catch (error) {
    Logger.error(TAG, 'Dev account auto-setup failed', error)
    passwordCache.clearPasswordCaches()
    reduxStore.store.dispatch(accountActions.cancelCreateOrRestoreAccount())
    return null
  }
}

async function showDevToast({ message }: DevToastNotice) {
  if (hasShownToast) {
    return
  }
  hasShownToast = true

  const { navigationService, sleepModule } = loadWalletStackModules()

  // Wait until the navigator is ready and splash screen is dismissed so the toast is visible
  for (
    let i = 0;
    i < 50 && !navigationService.navigatorIsReadyRef.current;
    i++
  ) {
    await sleepModule.sleep(100)
  }

  Toast.showWithGravity(message, Toast.LONG, Toast.BOTTOM)
}

function ensureDevAccountSetup(
  config: DevAccountConfig,
): Promise<DevToastNotice | null> {
  if (!setupPromise) {
    setupPromise = setupDevAccount(config)
  }
  return setupPromise
}

export function withDevAccountSetup<P extends Record<string, unknown>>(
  AppComponent: React.ComponentType<P>,
  config: DevAccountConfig,
): React.ComponentType<P> {
  function DevAccountSetupWrapper(props: P) {
    const [ready, setReady] = useState(false)
    const [toastNotice, setToastNotice] = useState<DevToastNotice | null>(null)

    useEffect(() => {
      let cancelled = false
      ensureDevAccountSetup(config)
        .then((notice) => {
          if (!cancelled) {
            setToastNotice(notice)
          }
        })
        .catch(() => {
          // Errors are logged inside setupDevAccount
        })
        .finally(() => {
          if (!cancelled) {
            setReady(true)
          }
        })

      return () => {
        cancelled = true
      }
    }, [])

    useEffect(() => {
      if (ready && toastNotice) {
        void showDevToast(toastNotice)
      }
    }, [ready, toastNotice])

    if (!ready) {
      return null
    }

    return <AppComponent {...props} />
  }

  return DevAccountSetupWrapper
}
