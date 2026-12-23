import { useRef, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import {
  Camera,
  LineLayer,
  MapView,
  RasterDemSource,
  ShapeSource,
  Terrain,
  type ElevationProfile,
} from '@rnmapbox/maps';

import type { ExampleWithMetadata } from '../common/ExampleMetadata'; // exclude-from-example-doc

const coordinates = [
  [6.579, 45.392],
  [6.584, 45.395],
  [6.589, 45.397],
  [6.594, 45.401],
  [6.6, 45.404],
];

const GenerateElevationProfile = () => {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ElevationProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    if (!map.current) {
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await map.current.generateElevationProfile(coordinates));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={map}
        style={styles.map}
        styleURL="mapbox://styles/mapbox/outdoors-v12"
        onMapIdle={() => setReady(true)}
      >
        <Camera
          defaultSettings={{
            centerCoordinate: [6.589, 45.398],
            zoomLevel: 12.5,
          }}
        />
        <RasterDemSource
          id="dem"
          url="mapbox://mapbox.mapbox-terrain-dem-v1"
          tileSize={512}
          maxZoomLevel={14}
        >
          <Terrain style={{ exaggeration: 1 }} />
        </RasterDemSource>
        <ShapeSource id="route" shape={{ type: 'LineString', coordinates }}>
          <LineLayer
            id="route-line"
            style={{ lineColor: '#0066cc', lineWidth: 4 }}
          />
        </ShapeSource>
      </MapView>
      <View style={styles.results}>
        <Button
          title={busy ? 'Generating…' : 'Generate elevation profile'}
          disabled={!ready || busy}
          onPress={generate}
        />
        <Text>Keep the whole route visible so its terrain data is loaded.</Text>
        {error && <Text>{error}</Text>}
        {result && (
          <>
            <Text>
              Min: {result.minElevation.toFixed(0)} m · Max:{' '}
              {result.maxElevation.toFixed(0)} m
            </Text>
            <Text>
              Ascent: {result.totalAscent.toFixed(0)} m · Descent:{' '}
              {result.totalDescent.toFixed(0)} m
            </Text>
            {result.profile.map(([distance, elevation], index) => (
              <Text key={index}>
                {distance.toFixed(0)} m → {elevation.toFixed(0)} m elevation
              </Text>
            ))}
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  results: { padding: 12, gap: 4 },
});

export default GenerateElevationProfile;

/* end-example-doc */

const metadata: ExampleWithMetadata['metadata'] = {
  title: 'Generate Elevation Profile',
  tags: ['MapView#generateElevationProfile', 'Terrain', 'RasterDemSource'],
  docs: `
Samples an ordered route using loaded terrain data. Returns pairs of cumulative horizontal distance and elevation, with minimum and maximum elevation, total ascent and total descent. All values are in meters. Set terrain exaggeration to 1 for real-world elevations.
`,
  webSupported: true,
};
GenerateElevationProfile.metadata = metadata;
