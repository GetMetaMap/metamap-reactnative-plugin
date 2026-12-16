// swift-tools-version: 5.9
// Swift Package Manager manifest for the MetaMap React Native SDK.
//
// React Native 0.89 makes SwiftPM the default for new iOS apps. Its autolinker
// looks for a hand-written manifest at either `<package>/Package.swift` or
// `<package>/ios/Package.swift`; this file uses the second layout so the npm
// package root stays free of SwiftPM artifacts (.build/, .swiftpm/,
// Package.resolved).
//
// A manifest that React Native did not generate is treated as "self-managed":
// the autolinker references it directly instead of synthesising one from
// `react-native-metaMap-sdk.podspec`. That is required here, because
// `react-native spm scaffold` drops non-React pod dependencies with a warning
// ("Unknown dependency") and would therefore produce a package that does not
// link MetaMapSDK.
//
// The target compiles the same sources as the podspec, so CocoaPods and
// SwiftPM stay in step. Keep the iOS deployment target equal to `s.platforms`
// in the podspec and to MetaMapSDK's own manifest.

import PackageDescription

// The autolinker exposes each self-managed package through a symlink at
// `<app>/ios/build/generated/autolinking/libs/<name>/`, and SwiftPM resolves
// relative package paths against that location. These two paths therefore
// reach React Native's prebuilt XCFrameworks and the app's generated codegen
// package, and match what React Native writes into the packages it generates
// itself.
let reactNativePackagePath = "../../../../xcframeworks"
let reactCodegenPackagePath = "../../../ios"

// Headers only: React Native links the frameworks themselves into the app.
let reactNativeHeaders: [Target.Dependency] = [
    .product(name: "ReactHeaders", package: "ReactNative"),
    .product(name: "ReactNativeHeaders", package: "ReactNative"),
    .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
    .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
]

let package = Package(
    name: "MetaMapRNSdk",
    platforms: [
        .iOS("15.6")
    ],
    products: [
        .library(
            name: "MetaMapRNSdk",
            targets: ["MetaMapRNSdk"]
        )
    ],
    dependencies: [
        .package(name: "ReactNative", path: reactNativePackagePath),
        .package(name: "React-GeneratedCode", path: reactCodegenPackagePath),
        .package(
            url: "https://github.com/GetMetaMap/metamap-ios-sdk.git",
            from: "3.23.34"
        ),
    ],
    targets: [
        .target(
            name: "MetaMapRNSdk",
            dependencies: reactNativeHeaders + [
                .product(name: "MetaMapSDK", package: "metamap-ios-sdk")
            ],
            path: ".",
            // The legacy static-library project is kept for older integrations
            // and is not part of any build SwiftPM drives.
            exclude: [
                "MetaMapRNSdk.xcodeproj",
                "MetaMapRNSdk.xcworkspace",
            ],
            sources: ["MetaMapRNSdk.m"],
            publicHeadersPath: "include",
            cSettings: [
                // Matches what CocoaPods defines for New Architecture builds.
                .define("RCT_NEW_ARCH_ENABLED", to: "1")
            ]
        )
    ]
)
