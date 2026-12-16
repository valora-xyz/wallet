import { registerRootComponent } from 'expo'
import Constants from 'expo-constants'
import { createApp } from 'wallet-stack'
import Logo from './assets/Logo'
import WelcomeLogo from './assets/WelcomeLogo'
import background from './assets/background.jpg'
import introBackground from './assets/intro-background.png'
import { withDevAccountSetup } from './devAccountSetup'

const expoConfig = Constants.expoConfig
if (!expoConfig) {
  throw new Error('expoConfig is not available')
}

const App = createApp({
  registryName: expoConfig.extra?.registryName,
  displayName: expoConfig.name,
  deepLinkUrlScheme: expoConfig.scheme![0],
  ios: { appStoreId: expoConfig.extra?.appStoreId },
  networks: expoConfig.extra?.networks,
  features: {
    cloudBackup: true,
    sentry: { clientUrl: process.env.EXPO_PUBLIC_SENTRY_CLIENT_URL! },
    statsig: { apiKey: process.env.EXPO_PUBLIC_STATSIG_API_KEY! },
    walletConnect: {
      projectId: process.env.EXPO_PUBLIC_WALLET_CONNECT_PROJECT_ID!,
    },
    mixpanel: {
      token: process.env.EXPO_PUBLIC_MIXPANEL_TOKEN!,
    },
  },
  themes: {
    default: {
      assets: {
        brandLogo: Logo,
        welcomeLogo: WelcomeLogo,
        welcomeBackgroundImage: introBackground,
        onboardingSuccessBackgroundImage: background,
        splashBackgroundImage: background,
      },
    },
  },
  locales: expoConfig.locales ?? {},
  screens: {
    tabs: ({ defaultTabs }) => {
      return {
        screens: [
          defaultTabs.wallet,
          defaultTabs.activity,
          defaultTabs.discover,
        ],
        initialScreen: 'activity',
      }
    },
  },
  experimental: {
    firebase: expoConfig.extra?.firebaseEnabled ?? false,
    alchemyApiKey: process.env.EXPO_PUBLIC_ALCHEMY_API_KEY!,
    bidali: {
      url: process.env.EXPO_PUBLIC_BIDALI_URL!,
    },
    inviteFriends: {
      shareUrl: 'www.valora.xyz',
    },
    notificationCenter: true,
    phoneNumberVerification: true,
    zendeskConfig: {
      apiKey: process.env.EXPO_PUBLIC_ZENDESK_API_KEY!,
      projectName: 'valoraapp',
    },
    otaTranslations: {
      crowdinDistributionHash: 'e-f9f6869461793b9d1a353b2v7c',
    },
    recaptcha: {
      iosSiteKey: '6LfSJ9grAAAAAGutFwc2FJdW6U2x8-x62AtOmbc9',
      androidSiteKey: '6LfB_tYrAAAAAHYwSI9MPdXJE29PbtgRYnLb66aZ',
    },
  },
})

// TODO: Move dev account auto-setup into wallet-stack (e.g. via createApp())
const devMnemonic = __DEV__ ? process.env.EXPO_PUBLIC_DEV_MNEMONIC : undefined
const devPin = __DEV__ ? process.env.EXPO_PUBLIC_DEV_PIN : undefined

const RootApp =
  __DEV__ && (devMnemonic || devPin)
    ? withDevAccountSetup(App, {
        mnemonic: devMnemonic,
        pin: devPin,
      })
    : App

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(RootApp)
