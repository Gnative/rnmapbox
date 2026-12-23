import type { ElevationProfile } from '../types/ElevationProfile';
import type { Position } from '../types/Position';

import { calculateDistance } from './geoUtils';

export function elevationProfileCoordinates(
  coordinates: Position[],
): Position[] {
  if (coordinates.length === 0) {
    throw new Error(
      'generateElevationProfile requires at least one coordinate',
    );
  }

  // Validate and copy before querying so caller mutations cannot change the route.
  return coordinates.map(([longitude, latitude], index): Position => {
    if (
      typeof longitude !== 'number' ||
      typeof latitude !== 'number' ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90
    ) {
      throw new Error(
        `generateElevationProfile: invalid coordinate at index ${index}`,
      );
    }
    return [longitude, latitude];
  });
}

export async function generateElevationProfile(
  coordinates: Position[],
  queryElevations: (coordinates: Position[]) => Promise<(number | null)[]>,
): Promise<ElevationProfile> {
  const positions = elevationProfileCoordinates(coordinates);
  const elevations = await queryElevations(positions);
  if (elevations.length !== positions.length) {
    throw new Error(
      'generateElevationProfile: elevation count does not match coordinate count',
    );
  }

  const profile: ElevationProfile['profile'] = [];
  let distance = 0;
  let minElevation = Infinity;
  let maxElevation = -Infinity;
  let totalAscent = 0;
  let totalDescent = 0;
  let previousElevation: number | undefined;

  for (const [index, coordinate] of positions.entries()) {
    const elevation = elevations[index];
    if (typeof elevation !== 'number' || !Number.isFinite(elevation)) {
      throw new Error(
        `generateElevationProfile: no terrain elevation at index ${index}`,
      );
    }
    const previousCoordinate = positions[index - 1];
    if (previousCoordinate) {
      distance += calculateDistance(previousCoordinate, coordinate, {
        units: 'meters',
      });
    }
    if (previousElevation !== undefined) {
      const change = elevation - previousElevation;
      totalAscent += Math.max(change, 0);
      totalDescent += Math.max(-change, 0);
    }
    profile.push([distance, elevation]);
    minElevation = Math.min(minElevation, elevation);
    maxElevation = Math.max(maxElevation, elevation);
    previousElevation = elevation;
  }

  return { profile, minElevation, maxElevation, totalAscent, totalDescent };
}
