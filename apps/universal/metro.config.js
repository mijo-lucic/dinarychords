const { resolve } = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const { devApiProxy } = require('./scripts/dev-api-proxy');

const config = getDefaultConfig(__dirname);
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) =>
  devApiProxy(enhanceMiddleware ? enhanceMiddleware(middleware, server) : middleware);
// Expo inlines both origins into the web bundle.
config.cacheVersion = [
  config.cacheVersion, process.env.EXPO_PUBLIC_WEB_ORIGIN, process.env.EXPO_PUBLIC_IDENTITY_ORIGIN,
].join(':');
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
