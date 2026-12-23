import Foundation
import XCTest

final class RNMBXElevationProfileTests: XCTestCase {
  @objc func testDistancesAndSummary() throws {
    let coordinates: [[NSNumber]] = [[0, 0], [1, 0], [1, 1], [1, 1], [2, 1]]
    var elevations = [-20.0, 100.0, 40.0, 40.0, 70.0].makeIterator()
    let result = try RNMBXElevationProfile.generate(coordinates: coordinates) { _ in elevations.next() }
    let profile = try XCTUnwrap(result["profile"] as? [[Double]])
    XCTAssertEqual(result["minElevation"] as? Double, -20)
    XCTAssertEqual(result["maxElevation"] as? Double, 100)
    XCTAssertEqual(result["totalAscent"] as? Double, 150)
    XCTAssertEqual(result["totalDescent"] as? Double, 60)
    XCTAssertEqual(profile[0][0], 0)
    XCTAssertEqual(profile[1][0], 111195.08, accuracy: 1)
    XCTAssertEqual(profile[2][0], 222390.16, accuracy: 1)
    XCTAssertEqual(profile[3][0], profile[2][0])
    XCTAssertEqual(profile[4][0], 333568.30, accuracy: 1)
    XCTAssertEqual(profile.map { $0[1] }, [-20, 100, 40, 40, 70])
  }

  @objc func testAntimeridian() throws {
    let result = try RNMBXElevationProfile.generate(coordinates: [[179.9, 0], [-179.9, 0]]) { _ in 0 }
    let profile = try XCTUnwrap(result["profile"] as? [[Double]])
    XCTAssertEqual(profile[1][0], 22239.02, accuracy: 0.1)
  }

  @objc func testSingleZeroElevationSample() throws {
    let result = try RNMBXElevationProfile.generate(coordinates: [[0, 0]]) { _ in 0 }
    XCTAssertEqual(result["profile"] as? [[Double]], [[0, 0]])
    for key in ["minElevation", "maxElevation", "totalAscent", "totalDescent"] {
      XCTAssertEqual(result[key] as? Double, 0)
    }
  }

  @objc func testInvalidCoordinatesAreRejectedBeforeQuerying() {
    let inputs: [[[NSNumber]]] = [[], [[0]], [[0, 91]], [[NSNumber(value: Double.nan), 0]]]
    for coordinates in inputs {
      var queried = false
      XCTAssertThrowsError(try RNMBXElevationProfile.generate(coordinates: coordinates) { _ in
        queried = true
        return 0
      })
      XCTAssertFalse(queried)
    }
  }

  @objc func testMissingElevationsAreRejected() {
    for elevation: Double? in [nil, .nan, .infinity, -.infinity] {
      XCTAssertThrowsError(try RNMBXElevationProfile.generate(coordinates: [[0, 0]]) { _ in elevation }) { error in
        XCTAssertEqual(error.localizedDescription, "generateElevationProfile: no terrain elevation at index 0")
      }
    }
  }
}

// Run as a standalone macOS test executable alongside RNMBXElevationProfile.swift,
// linking the macOS slice of the Turf xcframework installed by CocoaPods.
@main
enum ElevationProfileTestRunner {
  static func main() {
    let suite = RNMBXElevationProfileTests.defaultTestSuite
    suite.run()
    guard let run = suite.testRun, run.executionCount == 5, run.hasSucceeded else {
      exit(EXIT_FAILURE)
    }
  }
}
