export const InstallationPage =
  'https://github.com/expo/expo/blob/master/packages/expo-dev-menu/README.md';

/**
 * Minimum iOS version MetaMapSDK supports. Keep in sync with `s.platforms` in
 * react-native-metaMap-sdk.podspec and `platforms` in ios/Package.swift.
 */
export const IOS_DEPLOYMENT_TARGET = '15.6';

/**
 * MetaMapSDK release the plugin pins. Keep in sync with the `s.dependency`
 * line in react-native-metaMap-sdk.podspec and the `from:` version in
 * ios/Package.swift.
 */
export const METAMAP_SDK_VERSION = '3.23.34';

/**
 * CocoaPods Trunk became read-only on 2026-12-02 and is frozen at MetaMapSDK
 * 3.23.33, so newer releases can only be resolved straight from git.
 */
export const METAMAP_SDK_GIT = 'https://github.com/GetMetaMap/metamap-ios-sdk.git';
