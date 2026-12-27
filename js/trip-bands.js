// Grey bands under the net change line on the days that fall within a trip. The chart clips them
// to its shaded area (#cash-flow-clip).
// Trips need both a start and an end date to be marked.
import { parseDateKey } from './utils.js';

const dayLength = 24 * 60 * 60 * 1000;
// Keeps a short trip visible when the chart covers years (in viewBox units).
const minimumWidth = 3;

const datedTrips = trips => trips.filter(trip => trip.start_date && trip.end_date);
// Rounding absorbs the hour gained or lost when the clocks change.
const dayIndex = (key, startKey) => Math.round((parseDateKey(key) - parseDateKey(startKey)) / dayLength);

// One { x, width } per trip that overlaps the chart. coordinates holds one point per day from
// startKey; each day owns the space halfway to its neighbours, cut off at the ends of the chart.
export function tripBands(trips, startKey, coordinates) {
  const last = coordinates.length - 1;
  const left = coordinates[0].x;
  const right = coordinates[last].x;
  if (!last) return [];
  const step = (right - left) / last;
  return datedTrips(trips).flatMap(trip => {
    const first = dayIndex(trip.start_date, startKey);
    const final = dayIndex(trip.end_date, startKey);
    if (final < 0 || first > last) return [];
    const from = Math.max(left, left + (first - 0.5) * step);
    const to = Math.min(right, left + (final + 0.5) * step);
    const width = Math.max(to - from, minimumWidth);
    const x = Math.min(Math.max((from + to - width) / 2, left), right - width);
    return [{ x, width }];
  });
}

export const tripBandsHtml = bands => bands.map(({ x, width }) => `<rect x="${x.toFixed(1)}" y="0" width="${width.toFixed(1)}" height="160"/>`).join('');

export const tripNamesOn = (trips, key) => datedTrips(trips).filter(trip => trip.start_date <= key && trip.end_date >= key).map(trip => trip.name).join(', ');
