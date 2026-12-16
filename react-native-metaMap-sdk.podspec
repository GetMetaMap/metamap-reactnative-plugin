require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-metaMap-sdk"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.description  = <<-DESC
                  react-native-metaMap-sdk
                   DESC
  s.homepage     = "https://github.com/github_account/react-native-metaMap-sdk"
  s.license      = "MIT"
  # s.license    = { :type => "MIT", :file => "FILE_LICENSE" }
  s.authors      = { "Avo Sukiasyan" => "avetik.sukiasyan@metamap.com" }
  # Keep in sync with `platforms` in ios/Package.swift and with MetaMapSDK's
  # own manifest, which requires iOS 15.6.
  s.platforms    = { :ios => "15.6" }
  s.source           = { :path => '.' }
  s.static_framework = true
  # The same sources the SwiftPM target in ios/Package.swift compiles, so
  # CocoaPods and Swift Package Manager stay in step.
  s.source_files = "ios/**/*.{h,m,swift}"
  s.requires_arc = true
  s.dependency "React"
  # CocoaPods Trunk became read-only on 2026-12-02 and is permanently frozen at
  # MetaMapSDK 3.23.33, so `pod install` can no longer resolve newer versions
  # from the central index. The host app's Podfile must point CocoaPods at the
  # git tag directly (see docs/metaMap-reactNative.md):
  #
  #   pod 'MetaMapSDK', :git => 'https://github.com/GetMetaMap/metamap-ios-sdk.git',
  #                     :tag => '3.23.34'
  #
  # That declaration satisfies the dependency below.
  s.dependency 'MetaMapSDK', '3.23.34'
  # s.dependency "..."
end

