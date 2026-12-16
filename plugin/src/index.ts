import {
  withPlugins,
  AndroidConfig,
  withProjectBuildGradle,
  ConfigPlugin,
  WarningAggregator,
  ExportedConfigWithProps,
  withDangerousMod,
  createRunOncePlugin,
} from '@expo/config-plugins';
import { ExpoConfig } from '@expo/config-types';
import path from 'path';
import fs from 'fs';
import {
  InstallationPage,
  IOS_DEPLOYMENT_TARGET,
  METAMAP_SDK_GIT,
  METAMAP_SDK_VERSION,
} from './constants';

const pkg = require('react-native-metamap-sdk/package.json');

const CAMERA_USAGE = 'Allow $(PRODUCT_NAME) to access your camera';
const MICROPHONE_USAGE = 'Allow $(PRODUCT_NAME) to access your microphone';

async function readFileAsync(path: string): Promise<string> {
  return fs.promises.readFile(path, 'utf8');
}

async function saveFileAsync(path: string, content: string): Promise<void> {
  return fs.promises.writeFile(path, content, 'utf8');
}

function addLines(content: string, find: string | RegExp, offset: number, toAdd: string[]) {
  const lines = content.split('\n');

  let lineIndex = lines.findIndex((line) => line.match(find));

  for (const newLine of toAdd) {
    if (!content.includes(newLine)) {
      lines.splice(lineIndex + offset, 0, newLine);
      lineIndex++;
    }
  }

  return lines.join('\n');
}

// Because we need the package to be added AFTER the React and Google maven packages, we create a new allprojects.
// It's ok to have multiple allprojects.repositories, so we create a new one since it's cheaper than tokenizing
// the existing block to find the correct place to insert our camera maven.
const gradleMaven =
  'allprojects { repositories { maven { url "$rootDir/../node_modules/react-native-metaMap-sdk/android/maven" } } }';

const withAndroidCameraGradle: ConfigPlugin = (config) => {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language === 'groovy') {
      config.modResults.contents = setGradleMaven(config.modResults.contents);
    } else {
      throw new Error('Cannot add camera maven gradle because the build.gradle is not groovy');
    }
    return config;
  });
};

export function setGradleMaven(buildGradle: string): string {
  if (buildGradle.includes('react-native-metaMap-sdk/android/maven')) {
    return buildGradle;
  }

  return buildGradle + `\n${gradleMaven}\n`;
}

const withCamera: ConfigPlugin<{
  cameraPermission?: string;
  microphonePermission?: string;
} | void> = (config, { cameraPermission, microphonePermission } = {}) => {
  if (!config.ios) config.ios = {};
  if (!config.ios.infoPlist) config.ios.infoPlist = {};
  config.ios.infoPlist.NSCameraUsageDescription =
    cameraPermission || config.ios.infoPlist.NSCameraUsageDescription || CAMERA_USAGE;
  config.ios.infoPlist.NSMicrophoneUsageDescription =
    microphonePermission || config.ios.infoPlist.NSMicrophoneUsageDescription || MICROPHONE_USAGE;

  return withPlugins(config, [
    [
      AndroidConfig.Permissions.withPermissions,
      [
        'android.permission.CAMERA',
        // Optional
        'android.permission.RECORD_AUDIO',
      ],
    ],
    withAndroidCameraGradle,
  ]);
};

function podfilePath(config: ExportedConfigWithProps): string {
  return path.join(config.modRequest.platformProjectRoot, 'Podfile');
}

/**
 * Applies one edit to the Podfile.
 *
 * React Native 0.89 builds iOS apps with Swift Package Manager by default, and
 * such a project may carry no Podfile at all — then there is nothing to patch
 * and the SwiftPM manifest in ios/Package.swift covers the dependency instead.
 * Each edit runs as its own mod so that one failing cannot discard another.
 */
async function editPodfile(
  config: ExportedConfigWithProps,
  label: string,
  action: (podfile: string) => string
) {
  const file = podfilePath(config);
  if (!fs.existsSync(file)) {
    return;
  }
  try {
    const podfile = action(await readFileAsync(file));
    await saveFileAsync(file, podfile);
  } catch (e) {
    WarningAggregator.addWarningIOS(
      'react-native-metamap-sdk',
      `Couldn't apply "${label}" to the Podfile - ${e}.
Apply it by hand, or see the installation instructions: ${InstallationPage}`
    );
  }
}

/** Compares dotted numeric versions; negative when `a` is older than `b`. */
function compareVersions(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Raises `platform :ios` to MetaMapSDK's minimum, never lowers it. */
export function setIosDeploymentTarget(podfile: string, minimum: string): string {
  const platform = /platform :ios,\s*(['"])([\d.]+)\1/;
  const match = podfile.match(platform);
  if (!match || compareVersions(match[2], minimum) >= 0) {
    return podfile;
  }
  return podfile.replace(platform, `platform :ios, '${minimum}'`);
}

/**
 * Points CocoaPods at the MetaMapSDK git tag.
 *
 * CocoaPods Trunk became read-only on 2026-12-02 and is permanently frozen at
 * MetaMapSDK 3.23.33, so `pod install` cannot resolve newer releases from the
 * central index. SwiftPM consumers need none of this: ios/Package.swift
 * already declares the same git tag.
 */
export function setMetaMapSdkPod(podfile: string): string {
  if (podfile.includes(METAMAP_SDK_GIT)) {
    return podfile;
  }
  const target = podfile.match(/^target\s+(['"])[^'"]+\1\s+do\s*$/m);
  if (!target || target.index === undefined) {
    throw new Error('no application target block found');
  }
  const pod = `  pod 'MetaMapSDK', :git => '${METAMAP_SDK_GIT}', :tag => '${METAMAP_SDK_VERSION}'`;
  const insertAt = target.index + target[0].length;
  return `${podfile.slice(0, insertAt)}\n${pod}${podfile.slice(insertAt)}`;
}

const withMetaMapPodfile: ConfigPlugin = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      await editPodfile(config, 'iOS deployment target', (podfile) =>
        setIosDeploymentTarget(podfile, IOS_DEPLOYMENT_TARGET)
      );
      await editPodfile(config, 'MetaMapSDK pod', setMetaMapSdkPod);
      return config;
    },
  ]);
};

const withDevMenuPodfile: ConfigPlugin = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      // Only a project that already depends on expo-dev-menu gets the pod; for
      // everyone else there is nothing to wire up.
      let packagePath: string;
      try {
        packagePath = path.dirname(require.resolve('expo-dev-menu/package.json'));
      } catch {
        return config;
      }

      await editPodfile(config, 'expo-dev-menu pod', (podfile) => {
        // Match both variations of Ruby config:
        // unknown: pod 'expo-dev-menu', path: '../node_modules/expo-dev-menu', :configurations => :debug
        // Rubocop: pod 'expo-dev-menu', path: '../node_modules/expo-dev-menu', configurations: :debug
        if (
          podfile.match(
            /pod ['"]expo-dev-menu['"],\s?path: ['"][^'"]*node_modules\/expo-dev-menu['"],\s?:?configurations:?\s(?:=>\s)?:debug/
          )
        ) {
          return podfile;
        }
        const relativePath = path.relative(config.modRequest.platformProjectRoot, packagePath);
        return addLines(podfile, 'use_react_native', 0, [
          `  pod 'expo-dev-menu', path: '${relativePath}', :configurations => :debug`,
        ]);
      });
      return config;
    },
  ]);
};

const index = (config: ExpoConfig) => {
  config = withMetaMapPodfile(config);
  config = withDevMenuPodfile(config);
  config = withCamera(config);
  return config;
};

export default createRunOncePlugin(index, pkg.name, pkg.version);
