const { resolve } = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
const resolveRequest = config.resolver.resolveRequest;
const snapshot = process.env.DINARICCHORDS_CATALOG_SNAPSHOT
  ?? resolve(__dirname, '../../packages/catalog-data/demo-songs.json');

config.resolver.resolveRequest = (context, moduleName, platform) =>
  (resolveRequest ?? context.resolveRequest)(
    context,
    moduleName === '@dinaric-chords/catalog-snapshot' ? snapshot : moduleName,
    platform,
  );

module.exports = withNativeWind(config, { input: './global.css' });
