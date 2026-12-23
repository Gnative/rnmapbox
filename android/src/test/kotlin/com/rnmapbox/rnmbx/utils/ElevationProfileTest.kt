package com.rnmapbox.rnmbx.utils

import com.mapbox.geojson.Point
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class ElevationProfileTest {
    @Test
    fun `calculates distances and all ascent and descent including negative elevations`() {
        val coordinates = listOf(Point.fromLngLat(0.0, 0.0), Point.fromLngLat(1.0, 0.0), Point.fromLngLat(1.0, 1.0), Point.fromLngLat(1.0, 1.0), Point.fromLngLat(2.0, 1.0))
        val elevations = listOf(-20.0, 100.0, 40.0, 40.0, 70.0).iterator()
        val result = ElevationProfile.generate(coordinates) { elevations.next() }

        assertEquals(-20.0, result.minElevation)
        assertEquals(100.0, result.maxElevation)
        assertEquals(150.0, result.totalAscent)
        assertEquals(60.0, result.totalDescent)
        assertEquals(0.0, result.profile[0][0])
        assertEquals(111195.08, result.profile[1][0], 1.0)
        assertEquals(222390.16, result.profile[2][0], 1.0)
        assertEquals(result.profile[2][0], result.profile[3][0])
        assertEquals(333568.30, result.profile[4][0], 1.0)
        assertEquals(listOf(-20.0, 100.0, 40.0, 40.0, 70.0), result.profile.map { it[1] })
    }

    @Test
    fun `uses short distances across the antimeridian`() {
        val result = ElevationProfile.generate(listOf(Point.fromLngLat(179.9, 0.0), Point.fromLngLat(-179.9, 0.0))) { 0.0 }
        assertEquals(22239.02, result.profile[1][0], 0.1)
    }

    @Test
    fun `a single zero elevation sample has no distance ascent or descent`() {
        val result = ElevationProfile.generate(listOf(Point.fromLngLat(0.0, 0.0))) { 0.0 }
        assertEquals(0.0, result.profile.single()[0])
        assertEquals(0.0, result.minElevation)
        assertEquals(0.0, result.maxElevation)
        assertEquals(0.0, result.totalAscent)
        assertEquals(0.0, result.totalDescent)
    }

    @Test
    fun `rejects invalid coordinates before sampling`() {
        for (coordinates in listOf(emptyList(), listOf(Point.fromLngLat(0.0, 91.0)), listOf(Point.fromLngLat(Double.NaN, 0.0)))) {
            var queried = false
            assertThrows(IllegalArgumentException::class.java) {
                ElevationProfile.generate(coordinates) { queried = true; 0.0 }
            }
            assertEquals(false, queried)
        }
    }

    @Test
    fun `rejects missing and nonfinite elevations without partial results`() {
        for (elevation in listOf(null, Double.NaN, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY)) {
            val error = assertThrows(IllegalArgumentException::class.java) {
                ElevationProfile.generate(listOf(Point.fromLngLat(0.0, 0.0))) { elevation }
            }
            assertEquals("generateElevationProfile: no terrain elevation at index 0", error.message)
        }
    }
}
