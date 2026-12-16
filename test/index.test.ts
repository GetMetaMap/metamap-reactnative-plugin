/**
 * index.js resolves the native module once, at import time, preferring the
 * TurboModule and falling back to the legacy bridge. Each case therefore needs
 * a fresh module registry.
 */
function loadWithNativeModule(options: {
  turbo?: unknown;
  legacy?: unknown;
}): { MetaMapRNSdk: unknown } {
  let loaded: { MetaMapRNSdk: unknown };
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({
      NativeModules: options.legacy ? { MetaMapRNSdk: options.legacy } : {},
      TurboModuleRegistry: { get: () => options.turbo ?? null },
    }));
    loaded = require('../index.js');
  });
  return loaded!;
}

describe('MetaMapRNSdk export', () => {
  afterEach(() => {
    jest.resetModules();
    jest.dontMock('react-native');
  });

  it('returns the TurboModule when the New Architecture is on', () => {
    const turbo = { showFlow: jest.fn() };
    expect(loadWithNativeModule({ turbo }).MetaMapRNSdk).toBe(turbo);
  });

  it('falls back to the legacy bridge module', () => {
    const legacy = { showFlow: jest.fn() };
    expect(loadWithNativeModule({ legacy }).MetaMapRNSdk).toBe(legacy);
  });

  it('prefers the TurboModule over the legacy bridge', () => {
    const turbo = { showFlow: jest.fn() };
    const legacy = { showFlow: jest.fn() };
    expect(loadWithNativeModule({ turbo, legacy }).MetaMapRNSdk).toBe(turbo);
  });

  it('explains how to fix an unlinked native module', () => {
    const sdk = loadWithNativeModule({});
    // Accessing the getter is what throws, so the import itself stays safe.
    expect(() => sdk.MetaMapRNSdk).toThrow(/not linked/);
    expect(() => sdk.MetaMapRNSdk).toThrow(/pod install/);
  });

  it('exposes both flow methods on the resolved module', () => {
    const turbo = { showFlow: jest.fn(), showFlowWithConfigurationId: jest.fn() };
    const sdk = loadWithNativeModule({ turbo }) as {
      MetaMapRNSdk: Record<string, unknown>;
    };

    expect(typeof sdk.MetaMapRNSdk.showFlow).toBe('function');
    expect(typeof sdk.MetaMapRNSdk.showFlowWithConfigurationId).toBe('function');
  });
});
