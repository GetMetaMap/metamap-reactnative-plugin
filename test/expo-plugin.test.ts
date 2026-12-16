import {
  setGradleMaven,
  setIosDeploymentTarget,
  setMetaMapSdkPod,
} from '../plugin/src/index';
import { IOS_DEPLOYMENT_TARGET, METAMAP_SDK_GIT, METAMAP_SDK_VERSION } from '../plugin/src/constants';

/** A Podfile shaped like the one `expo prebuild` generates. */
function podfile(platform = "platform :ios, '13.4'"): string {
  return [
    "require Pod::Executable.execute_command('node', ['-p', 'require.resolve(\"react-native/scripts/react_native_pods.rb\")'])",
    '',
    platform,
    'prepare_react_native_project!',
    '',
    "target 'MyApp' do",
    '  use_expo_modules!',
    '  config = use_native_modules!',
    '',
    '  use_react_native!(:path => config[:reactNativePath])',
    'end',
    '',
  ].join('\n');
}

describe('setIosDeploymentTarget', () => {
  it('raises a target below MetaMapSDK’s minimum', () => {
    const out = setIosDeploymentTarget(podfile(), IOS_DEPLOYMENT_TARGET);
    expect(out).toContain(`platform :ios, '${IOS_DEPLOYMENT_TARGET}'`);
    expect(out).not.toContain("platform :ios, '13.4'");
  });

  it('leaves a higher target alone', () => {
    const out = setIosDeploymentTarget(podfile("platform :ios, '16.0'"), IOS_DEPLOYMENT_TARGET);
    expect(out).toContain("platform :ios, '16.0'");
  });

  it('leaves an equal target alone', () => {
    const input = podfile(`platform :ios, '${IOS_DEPLOYMENT_TARGET}'`);
    expect(setIosDeploymentTarget(input, IOS_DEPLOYMENT_TARGET)).toBe(input);
  });

  // '15.10' is newer than '15.6' even though it sorts lower as a string.
  it('compares versions numerically, not as text', () => {
    const out = setIosDeploymentTarget(podfile("platform :ios, '15.10'"), '15.6');
    expect(out).toContain("platform :ios, '15.10'");
  });

  it('handles double-quoted platform lines', () => {
    const out = setIosDeploymentTarget(podfile('platform :ios, "13.4"'), IOS_DEPLOYMENT_TARGET);
    expect(out).toContain(`platform :ios, '${IOS_DEPLOYMENT_TARGET}'`);
  });

  it('is a no-op when the Podfile declares no platform', () => {
    const input = "target 'MyApp' do\nend\n";
    expect(setIosDeploymentTarget(input, IOS_DEPLOYMENT_TARGET)).toBe(input);
  });

  it('is idempotent', () => {
    const once = setIosDeploymentTarget(podfile(), IOS_DEPLOYMENT_TARGET);
    expect(setIosDeploymentTarget(once, IOS_DEPLOYMENT_TARGET)).toBe(once);
  });
});

describe('setMetaMapSdkPod', () => {
  it('adds the git-sourced pod at the pinned tag', () => {
    const out = setMetaMapSdkPod(podfile());
    expect(out).toContain(`pod 'MetaMapSDK', :git => '${METAMAP_SDK_GIT}'`);
    expect(out).toContain(`:tag => '${METAMAP_SDK_VERSION}'`);
  });

  // A pod declaration outside a target block is a Podfile syntax error.
  it('puts the pod inside the application target block', () => {
    const out = setMetaMapSdkPod(podfile());
    const target = out.indexOf("target 'MyApp' do");
    const pod = out.indexOf("pod 'MetaMapSDK'");
    const end = out.lastIndexOf('end');

    expect(pod).toBeGreaterThan(target);
    expect(pod).toBeLessThan(end);
  });

  it('is idempotent', () => {
    const once = setMetaMapSdkPod(podfile());
    expect(setMetaMapSdkPod(once)).toBe(once);
  });

  it('leaves an existing declaration untouched', () => {
    const existing = podfile().replace(
      "target 'MyApp' do",
      `target 'MyApp' do\n  pod 'MetaMapSDK', :git => '${METAMAP_SDK_GIT}', :tag => '9.9.9'`
    );
    expect(setMetaMapSdkPod(existing)).toBe(existing);
  });

  // Reported through the plugin's warning path rather than silently producing
  // a Podfile that cannot install.
  it('reports a Podfile with no target block', () => {
    expect(() => setMetaMapSdkPod("platform :ios, '15.6'\n")).toThrow();
  });
});

describe('setGradleMaven', () => {
  it('registers the MetaMap maven repository', () => {
    const out = setGradleMaven('// top-level build.gradle\n');
    expect(out).toContain('react-native-metaMap-sdk/android/maven');
  });

  it('is idempotent', () => {
    const once = setGradleMaven('// top-level build.gradle\n');
    expect(setGradleMaven(once)).toBe(once);
  });
});
