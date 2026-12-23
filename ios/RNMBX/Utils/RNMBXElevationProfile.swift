import Foundation
import Turf

enum RNMBXElevationProfile {
  private struct ProfileError: LocalizedError {
    let errorDescription: String?
  }

  static func generate(
    coordinates: [[NSNumber]],
    elevationAt: (LocationCoordinate2D) -> Double?
  ) throws -> [String: Any] {
    guard !coordinates.isEmpty else {
      throw ProfileError(errorDescription: "generateElevationProfile requires at least one coordinate")
    }
    let positions = try coordinates.enumerated().map { index, coordinate -> LocationCoordinate2D in
      guard coordinate.count >= 2,
            coordinate[0].doubleValue.isFinite,
            coordinate[1].doubleValue.isFinite,
            (-90...90).contains(coordinate[1].doubleValue) else {
        throw ProfileError(errorDescription: "generateElevationProfile: invalid coordinate at index \(index)")
      }
      return LocationCoordinate2D(latitude: coordinate[1].doubleValue, longitude: coordinate[0].doubleValue)
    }

    var profile: [[Double]] = []
    profile.reserveCapacity(positions.count)
    var distance = 0.0
    var minElevation = Double.infinity
    var maxElevation = -Double.infinity
    var totalAscent = 0.0
    var totalDescent = 0.0
    var previousElevation: Double?

    for (index, coordinate) in positions.enumerated() {
      guard let elevation = elevationAt(coordinate), elevation.isFinite else {
        throw ProfileError(errorDescription: "generateElevationProfile: no terrain elevation at index \(index)")
      }
      if index > 0 {
        // Use the same mean Earth radius as Turf JS on web.
        distance += RadianCoordinate2D(positions[index - 1]).distance(to: RadianCoordinate2D(coordinate)) * 6_371_008.8
      }
      if let previousElevation = previousElevation {
        let change = elevation - previousElevation
        totalAscent += max(change, 0)
        totalDescent += max(-change, 0)
      }
      profile.append([distance, elevation])
      minElevation = min(minElevation, elevation)
      maxElevation = max(maxElevation, elevation)
      previousElevation = elevation
    }

    return [
      "profile": profile,
      "minElevation": minElevation,
      "maxElevation": maxElevation,
      "totalAscent": totalAscent,
      "totalDescent": totalDescent
    ]
  }
}
