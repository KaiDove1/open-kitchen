// HAND-SIMPLIFIED, APPROXIMATE outline of Virginia and the District of Columbia, as [lon, lat] points, for a
// city-level map. It is NOT survey data: it was written from well-known border geography (the Potomac, the NC/TN
// line near 36.5-36.6 N, the KY/WV edge, the Chesapeake shore), so edges can be off by several miles. A Natural Earth
// (public domain) or Census outline can replace it later without changing anything else: keep the same exports.
export type Ring = readonly (readonly [number, number])[];

// Mainland: starts at the south-west tip (Cumberland Gap), runs east along the NC/TN line, north along the Atlantic
// and Chesapeake shore, up the Potomac, then down the WV and KY border back to the start.
const MAINLAND: Ring = [
  [-83.68, 36.6],
  [-82.9, 36.6],
  [-82.2, 36.59],
  [-81.68, 36.59],
  [-81.3, 36.57],
  [-80.9, 36.56],
  [-80.43, 36.55],
  [-79.95, 36.54],
  [-79.51, 36.54],
  [-78.97, 36.54],
  [-78.45, 36.54],
  [-77.9, 36.55],
  [-77.3, 36.55],
  [-76.92, 36.55],
  [-76.45, 36.55],
  [-76.02, 36.55],
  [-75.87, 36.55], // Atlantic coast
  [-75.95, 36.78],
  [-75.99, 36.9],
  [-76.01, 36.93], // Cape Henry
  [-76.15, 36.97],
  [-76.3, 36.96], // Hampton Roads
  [-76.3, 37.02],
  [-76.33, 37.12],
  [-76.38, 37.22],
  [-76.4, 37.3],
  [-76.34, 37.42],
  [-76.28, 37.55],
  [-76.3, 37.65], // Rappahannock mouth
  [-76.38, 37.75],
  [-76.25, 37.85],
  [-76.19, 37.9], // Smith Point
  [-76.35, 38.0], // Potomac mouth, Virginia shore
  [-76.55, 38.05],
  [-76.8, 38.15],
  [-76.96, 38.25],
  [-77.1, 38.32],
  [-77.28, 38.38], // Mathias Point
  [-77.31, 38.5],
  [-77.24, 38.62],
  [-77.1, 38.7], // Mount Vernon
  [-77.04, 38.79], // Alexandria, the DC line starts
  [-77.07, 38.83],
  [-77.04, 38.88],
  [-77.12, 38.93], // Chain Bridge
  [-77.25, 38.99],
  [-77.35, 39.06],
  [-77.47, 39.1],
  [-77.54, 39.2],
  [-77.6, 39.28],
  [-77.72, 39.32], // Harpers Ferry
  [-77.82, 39.14],
  [-78.03, 39.27],
  [-78.34, 39.46], // north tip near Winchester
  [-78.4, 39.2],
  [-78.55, 39.0],
  [-78.8, 38.85],
  [-79.0, 38.58],
  [-79.25, 38.45],
  [-79.5, 38.5],
  [-79.7, 38.4], // WV border
  [-79.9, 38.0],
  [-80.3, 37.55],
  [-80.5, 37.45],
  [-80.8, 37.4],
  [-81.2, 37.25],
  [-81.6, 37.2],
  [-81.97, 37.54], // KY and WV meet
  [-82.3, 37.4],
  [-82.72, 37.1],
  [-83.1, 36.85],
];

// Eastern Shore: a separate piece across the Chesapeake mouth.
const EASTERN_SHORE: Ring = [
  [-76.01, 37.12], // Cape Charles
  [-75.93, 37.15],
  [-75.85, 37.3],
  [-75.65, 37.5],
  [-75.45, 37.75],
  [-75.24, 38.03], // Maryland line, Atlantic side
  [-75.4, 38.02],
  [-75.65, 37.95],
  [-75.88, 37.9],
  [-75.95, 37.65],
  [-75.98, 37.4],
];

export const VIRGINIA_RINGS: readonly Ring[] = [MAINLAND, EASTERN_SHORE];

// The District: a diamond on the Potomac, drawn from its four corners.
export const DC_RING: Ring = [
  [-77.12, 38.93],
  [-77.04, 38.995],
  [-76.91, 38.89],
  [-77.04, 38.79],
];
