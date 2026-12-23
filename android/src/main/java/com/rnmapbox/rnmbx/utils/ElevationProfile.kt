package com.rnmapbox.rnmbx.utils

import com.mapbox.geojson.Point
import com.mapbox.turf.TurfConstants.UNIT_RADIANS
import com.mapbox.turf.TurfMeasurement

data class ElevationProfile(
    val profile: List<DoubleArray>,
    val minElevation: Double,
    val maxElevation: Double,
    val totalAscent: Double,
    val totalDescent: Double
) {
    companion object {
        fun generate(coordinates: List<Point>, elevationAt: (Point) -> Double?): ElevationProfile {
            require(coordinates.isNotEmpty()) { "generateElevationProfile requires at least one coordinate" }
            coordinates.forEachIndexed { index, coordinate ->
                require(coordinate.longitude().isFinite() && coordinate.latitude().isFinite() && coordinate.latitude() in -90.0..90.0) {
                    "generateElevationProfile: invalid coordinate at index $index"
                }
            }

            val profile = ArrayList<DoubleArray>(coordinates.size)
            var distance = 0.0
            var minElevation = Double.POSITIVE_INFINITY
            var maxElevation = Double.NEGATIVE_INFINITY
            var totalAscent = 0.0
            var totalDescent = 0.0
            var previousElevation: Double? = null

            coordinates.forEachIndexed { index, coordinate ->
                val elevation = elevationAt(coordinate)
                require(elevation != null && elevation.isFinite()) {
                    "generateElevationProfile: no terrain elevation at index $index"
                }
                if (index > 0) {
                    // Use the same mean Earth radius as Turf JS on web.
                    distance += TurfMeasurement.distance(coordinates[index - 1], coordinate, UNIT_RADIANS) * 6_371_008.8
                }
                previousElevation?.let {
                    val change = elevation - it
                    totalAscent += maxOf(change, 0.0)
                    totalDescent += maxOf(-change, 0.0)
                }
                profile.add(doubleArrayOf(distance, elevation))
                minElevation = minOf(minElevation, elevation)
                maxElevation = maxOf(maxElevation, elevation)
                previousElevation = elevation
            }

            return ElevationProfile(profile, minElevation, maxElevation, totalAscent, totalDescent)
        }
    }
}
