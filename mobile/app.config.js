// app.config.js — dynamic config that layers environment variables on top of
// the static app.json.

module.exports = ({ config }) => {
  const buildProfile = process.env.EAS_BUILD_PROFILE;
  const isDevBuild = buildProfile === 'development' || process.env.NODE_ENV === 'development';

  const plugins = (config.plugins || []).filter((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    if (!isDevBuild && name === 'expo-dev-client') return false;
    return true;
  });

  return {
    ...config,
    plugins,
    extra: {
      ...config?.extra,
      clerkPublishableKey: process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '',
      apiUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
    },
  };
};

