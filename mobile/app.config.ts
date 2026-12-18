import os from 'os';

function getLocalLanIp(): string | undefined {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return undefined;
}

// Robust detection for development mode
const IS_DEV = process.env.APP_VARIANT
  ? process.env.APP_VARIANT === 'development'
  : process.env.NODE_ENV === 'development' ||
    // Special check for local developer runs where APP_VARIANT might be missing
    (process.env.npm_lifecycle_event && process.env.npm_lifecycle_event.includes('dev'));

const DEV_IP = getLocalLanIp() || process.env.EXPO_PUBLIC_LOCAL_DEV_IP || 'localhost';
const API_URL = IS_DEV ? `http://${DEV_IP}:5000` : process.env.EXPO_PUBLIC_API_URL;
const AUDIO_PROXY_URL = process.env.EXPO_PUBLIC_AUDIO_PROXY_URL;

export default {
  expo: {
    name: IS_DEV ? 'Vibra (Dev)' : 'Vibra',
    slug: 'vibra-mobile',
    version: '1.1.1',
    orientation: 'portrait',
    icon: './assets/images/vibra-foreground.png',
    scheme: 'vibra',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    splash: {
      image: './assets/images/vibra-1024.png',
      resizeMode: 'contain',
      backgroundColor: '#09090b'
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: IS_DEV ? 'com.vibra.mobile.dev' : 'com.vibra.mobile',
      buildNumber: '1.0.0',
      infoPlist: {
        UIBackgroundModes: [
          'audio'
        ],
        NSBluetoothAlwaysUsageDescription: 'Vibra needs Bluetooth to discover and connect to your external speakers and headphones.',
        NSBluetoothPeripheralUsageDescription: 'Vibra needs Bluetooth to discover and connect to your external speakers and headphones.'
      }
    },
    android: {
      package: IS_DEV ? 'com.vibra.mobile.dev' : 'com.vibra.mobile',
      adaptiveIcon: {
        foregroundImage: './assets/images/vibra-foreground.png',
        backgroundColor: '#09090b',
        monochromeImage: './assets/images/vibra-monochrome.png'
      },
      edgeToEdgeEnabled: true,
      backgroundColor: '#09090b',
      predictiveBackGestureEnabled: false,
      permissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.MODIFY_AUDIO_SETTINGS',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
        'android.permission.WAKE_LOCK',
        'android.permission.BLUETOOTH_SCAN',
        'android.permission.BLUETOOTH_CONNECT',
        'android.permission.BLUETOOTH_ADVERTISE',
        'android.permission.ACCESS_FINE_LOCATION'
      ],
      intentFilters: [
        {
          action: 'VIEW',
          data: [
            {
              scheme: 'vibra'
            }
          ],
          category: [
            'BROWSABLE',
            'DEFAULT'
          ]
        }
      ]
    },
    web: {
      bundler: 'metro',
      output: 'static',
      favicon: './assets/images/vibra-foreground.png'
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      './plugins/withAndroidAuto.js',
      // Using our local manual plugin instead of the broken library plugin
      './plugins/withTrackPlayer.js',
      'expo-localization',
      './plugins/withAudioDeviceModule.js',
      './plugins/withRemoteConnectMedia.js',
      './plugins/withAndroidWidget.js',
      [
        '@sentry/react-native/expo',
        {
          url: 'https://sentry.io/',
          project: process.env.SENTRY_PROJECT,
          organization: process.env.SENTRY_ORG
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      router: {},
      apiUrl: API_URL,
      audioProxyUrl: AUDIO_PROXY_URL,
      eas: {
        projectId: 'c4a1e1ce-703f-4869-8dad-2ac45de57765'
      }
    },
    owner: 'alvy003'
  }
};
