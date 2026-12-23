#!/bin/bash
set -euo pipefail

# Run the iOS calculator on macOS without building the React Native example app.
# Requires Xcode and the Turf xcframework from `cd example/ios && pod install`.
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
developer_dir="$(xcode-select -p)/Platforms/MacOSX.platform/Developer"
turf_dir="$project_dir/example/ios/Pods/Turf/Turf.xcframework/macos-arm64_x86_64"
build_dir="$(mktemp -d "${TMPDIR:-/tmp}/rnmbx-elevation-tests.XXXXXX")"
trap 'rm -rf "$build_dir"' EXIT

xcrun swiftc \
  -module-cache-path "$build_dir/modules" \
  -I "$developer_dir/usr/lib" \
  -L "$developer_dir/usr/lib" -lXCTestSwiftSupport \
  -F "$turf_dir" -framework Turf \
  -F "$developer_dir/Library/Frameworks" -framework XCTest \
  -Xlinker -rpath -Xlinker "$turf_dir" \
  -Xlinker -rpath -Xlinker "$developer_dir/Library/Frameworks" \
  -Xlinker -rpath -Xlinker "$developer_dir/usr/lib" \
  "$project_dir/ios/RNMBX/Utils/RNMBXElevationProfile.swift" \
  "$project_dir/ios/Tests/RNMBXElevationProfileTests.swift" \
  -o "$build_dir/tests"
"$build_dir/tests"
