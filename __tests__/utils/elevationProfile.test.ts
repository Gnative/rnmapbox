import { generateElevationProfile } from '../../src/utils/elevationProfile';
import type { Position } from '../../src/types/Position';

describe('generateElevationProfile', () => {
  test('computes cumulative horizontal distances, extrema and all elevation changes', async () => {
    const coordinates = [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 1],
      [2, 1],
    ];
    const query = jest.fn().mockResolvedValue([-20, 100, 40, 40, 70]);
    const result = await generateElevationProfile(coordinates, query);

    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(coordinates);
    expect(result).toMatchObject({
      minElevation: -20,
      maxElevation: 100,
      totalAscent: 150,
      totalDescent: 60,
    });
    expect(result.profile.map(([, elevation]) => elevation)).toEqual([
      -20, 100, 40, 40, 70,
    ]);
    expect(result.profile[0]).toEqual([0, -20]);
    expect(result.profile[1]![0]).toBeCloseTo(111195.08, 2);
    expect(result.profile[2]![0]).toBeCloseTo(222390.16, 2);
    expect(result.profile[3]![0]).toBe(result.profile[2]![0]);
    expect(result.profile[4]![0]).toBeCloseTo(333568.3, 2);
  });

  test('uses the short distance across the antimeridian', async () => {
    const result = await generateElevationProfile(
      [
        [179.9, 0],
        [-179.9, 0],
      ],
      async () => [0, 0],
    );
    expect(result.profile[1]![0]).toBeCloseTo(22239.02, 2);
  });

  test('a single coordinate has zero distance and no ascent or descent', async () => {
    await expect(
      generateElevationProfile([[6, 45]], async () => [0]),
    ).resolves.toEqual({
      profile: [[0, 0]],
      minElevation: 0,
      maxElevation: 0,
      totalAscent: 0,
      totalDescent: 0,
    });
  });

  test.each([
    [10, 20, 30, 20, 0],
    [30, 20, 10, 0, 20],
    [-10, -10, -10, 0, 0],
  ])(
    'handles elevations %s, %s, %s',
    async (first, second, third, ascent, descent) => {
      const result = await generateElevationProfile(
        [
          [0, 0],
          [1, 0],
          [2, 0],
        ],
        async () => [first, second, third],
      );
      expect(result.totalAscent).toBe(ascent);
      expect(result.totalDescent).toBe(descent);
    },
  );

  test.each([null, NaN, Infinity, -Infinity])(
    'rejects unavailable elevation %s instead of returning partial totals',
    async (missing) => {
      await expect(
        generateElevationProfile(
          [
            [0, 0],
            [1, 0],
            [2, 0],
          ],
          async () => [10, missing, 20],
        ),
      ).rejects.toThrow('no terrain elevation at index 1');
    },
  );

  test.each<Position[][]>([
    [[]],
    [[[0]]],
    [[[NaN, 0]]],
    [[[0, Infinity]]],
    [[[0, 91]]],
    [[[0, -91]]],
    [[[0, 0], [1]]],
  ])('validates the entire input before querying: %j', async (coordinates) => {
    const query = jest.fn();
    await expect(generateElevationProfile(coordinates, query)).rejects.toThrow(
      /requires at least one coordinate|invalid coordinate at index/,
    );
    expect(query).not.toHaveBeenCalled();
  });

  test('rejects when the elevation count does not match the coordinates', async () => {
    await expect(
      generateElevationProfile(
        [
          [0, 0],
          [1, 0],
        ],
        async () => [0],
      ),
    ).rejects.toThrow('elevation count');
  });

  test('propagates query failures', async () => {
    const error = new Error('MapView detached');
    await expect(
      generateElevationProfile([[0, 0]], () => Promise.reject(error)),
    ).rejects.toBe(error);
  });

  test('ignores input altitudes and snapshots coordinates before the async query', async () => {
    const coordinates = [
      [0, 0, 1000],
      [1, 0, 2000],
    ];
    const pending = generateElevationProfile(coordinates, async (positions) => {
      expect(positions).toEqual([
        [0, 0],
        [1, 0],
      ]);
      return [10, 20];
    });
    coordinates[1]![0] = 90;
    const result = await pending;
    expect(result.profile[1]![0]).toBeCloseTo(111195.08, 2);
    expect(result.profile[1]![1]).toBe(20);
  });
});
