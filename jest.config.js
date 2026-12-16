// These tests cover the packaging manifests, the Expo config plugin and the JS
// entry point — all plain Node code with `react-native` mocked where needed.
// They deliberately avoid the jest-expo preset: it pulls in React Native's
// Jest preset, which moved to @react-native/jest-preset in 0.85 and no longer
// loads from the version expo-module-scripts depends on.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/build/'],
  transform: {
    '^.+\\.[jt]sx?$': [
      'babel-jest',
      {
        babelrc: false,
        configFile: false,
        presets: [
          ['@babel/preset-env', { targets: { node: 'current' } }],
          '@babel/preset-typescript',
        ],
      },
    ],
  },
};
