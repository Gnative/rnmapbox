export type ElevationProfile = {
  /** Cumulative horizontal distance and terrain elevation, both in meters. */
  profile: [distance: number, elevation: number][];
  /** Lowest sampled elevation in meters relative to mean sea level. */
  minElevation: number;
  /** Highest sampled elevation in meters relative to mean sea level. */
  maxElevation: number;
  /** Sum of positive elevation changes between samples, in meters. */
  totalAscent: number;
  /** Sum of negative elevation changes as a positive value, in meters. */
  totalDescent: number;
};
