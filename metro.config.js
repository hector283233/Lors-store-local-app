const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withNativeWind } = require('nativewind/metro');

// const config = {};
const config = mergeConfig(getDefaultConfig(__dirname), {});

// module.exports = withNativeWind(
//   mergeConfig(getDefaultConfig(__dirname), config),
//   { input: './global.css' },
// );

module.exports = withNativeWind(config, { input: './global.css' });