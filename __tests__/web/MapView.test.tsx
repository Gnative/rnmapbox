/**
 * @jest-environment jsdom
 */
import * as React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import mapboxgl from 'mapbox-gl';

import MapView from '../../src/web/components/MapView';

jest.mock('mapbox-gl', () => ({
  __esModule: true,
  default: {
    Map: jest.fn().mockImplementation(() => ({
      on: jest.fn(),
      remove: jest.fn(),
      setStyle: jest.fn(),
      setProjection: jest.fn(),
      getScaleFactor: jest.fn(() => 1),
      setScaleFactor: jest.fn(),
    })),
  },
}));

const MockMap = mapboxgl.Map as unknown as jest.Mock;

function renderMapView(props: React.ComponentProps<typeof MapView>) {
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(<MapView {...props} />, {
      createNodeMock: () => ({}),
    });
  });
  return renderer;
}

describe('web MapView', () => {
  beforeEach(() => {
    MockMap.mockClear();
  });

  test('generates an elevation profile from the map terrain samples', async () => {
    const renderer = renderMapView({});
    const map = MockMap.mock.results[0]!.value;
    map.queryTerrainElevation = jest
      .fn()
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(20)
      .mockReturnValueOnce(-10);
    const view = renderer.root.findByType(MapView).instance as MapView;
    const result = await view.generateElevationProfile([
      [0, 0],
      [1, 0],
      [2, 0],
    ]);

    expect(map.queryTerrainElevation.mock.calls).toEqual([
      [[0, 0]],
      [[1, 0]],
      [[2, 0]],
    ]);
    expect(result).toMatchObject({
      minElevation: -10,
      maxElevation: 20,
      totalAscent: 20,
      totalDescent: 30,
    });
    expect(result.profile[2]![0]).toBeCloseTo(222390.16, 2);
  });

  test('rejects a profile with unavailable terrain samples', async () => {
    const renderer = renderMapView({});
    const map = MockMap.mock.results[0]!.value;
    map.queryTerrainElevation = jest.fn().mockReturnValue(null);
    const view = renderer.root.findByType(MapView).instance as MapView;
    await expect(view.generateElevationProfile([[0, 0]])).rejects.toThrow(
      'no terrain elevation at index 0',
    );
  });

  test('creates the map with the projection prop', () => {
    renderMapView({ projection: 'globe' });

    expect(MockMap).toHaveBeenCalledWith(
      expect.objectContaining({ projection: 'globe' }),
    );
  });

  test('applies projection changes with setProjection', () => {
    const renderer = renderMapView({ projection: 'globe' });
    const map = MockMap.mock.results[0]!.value;

    act(() => {
      renderer.update(<MapView projection="mercator" />);
    });
    expect(map.setProjection).toHaveBeenCalledWith('mercator');

    act(() => {
      renderer.update(<MapView />);
    });
    expect(map.setProjection).toHaveBeenLastCalledWith(null);
    expect(map.setStyle).not.toHaveBeenCalled();
  });

  test('injects the mapbox-gl CSS once across maps and remounts', () => {
    const first = renderMapView({});
    renderMapView({});
    act(() => {
      first.unmount();
    });
    renderMapView({});

    expect(
      document.querySelectorAll('style#rnmapbox-mapbox-gl-css'),
    ).toHaveLength(1);
  });
});
