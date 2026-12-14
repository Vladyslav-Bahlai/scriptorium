// Конфиг Expo. Название приложения держим в одном месте: src/appName.json
const google = require('./config/google.json');
const { name } = require('./src/appName.json');

const BUNDLE_ID = 'com.vladbahlai.scriptorium';
const APP_GROUP = `group.${BUNDLE_ID}`;

module.exports = {
  expo: {
    name,
    slug: 'scriptorium',
    scheme: 'scriptorium',
    version: '0.0.2',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    ios: {
      bundleIdentifier: BUNDLE_ID,
      buildNumber: '2',
      supportsTablet: false,
      entitlements: { 'com.apple.security.application-groups': [APP_GROUP] },
      infoPlist: { LSTAppGroup: APP_GROUP },
    },
    android: {
      package: BUNDLE_ID,
      versionCode: 2,
      adaptiveIcon: {
        backgroundColor: '#3E2A1E',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
    },
    plugins: [
      '@bacons/apple-targets',
      ['@react-native-google-signin/google-signin', { iosUrlScheme: google.iosUrlScheme }],
      [
        'react-native-android-widget',
        {
          widgets: [
            {
              name: 'Spike',
              label: `${name} — проверка`,
              description: 'Показывает текст, записанный приложением',
              minWidth: '180dp',
              minHeight: '110dp',
              targetCellWidth: 3,
              targetCellHeight: 2,
              resizeMode: 'horizontal|vertical',
            },
          ],
        },
      ],
      ['expo-build-properties', { ios: { deploymentTarget: '17.0' } }],
    ],
    extra: { google, appGroup: APP_GROUP },
  },
};
