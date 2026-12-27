module.exports = ({ config }) => {
  const iosClient = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const plugins = [...config.plugins, 'expo-apple-authentication'];
  if (iosClient && iosClient.endsWith('.apps.googleusercontent.com')) {
    plugins.push(['@react-native-google-signin/google-signin', {
      iosUrlScheme: iosClient.split('.').reverse().join('.'),
    }]);
  }
  return {
    ...config,
    ios: {
      ...config.ios,
      bundleIdentifier: process.env.IOS_BUNDLE_ID || config.ios.bundleIdentifier || 'com.anburuzzo.dnatshirt',
      usesAppleSignIn: true,
    },
    plugins,
    extra: {
      ...config.extra,
      // Set EXPO_PUBLIC_EAS_PROJECT_ID (from `eas init`) at build time so
      // push tokens can be issued; see docs/push-and-eas.md.
      eas: {
        ...(config.extra?.eas || {}),
        ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID
          ? { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID }
          : {}),
      },
    },
  };
};
