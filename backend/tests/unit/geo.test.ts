import { haversineDistanceKm } from '../../src/utils/geo';

describe('haversineDistanceKm', () => {
  it('returns 0 for identical points', () => {
    expect(haversineDistanceKm(17.3843, 78.4583, 17.3843, 78.4583)).toBe(0);
  });

  it('matches the known straight-line distance between two real cities', () => {
    // Hyderabad to Bangalore is ~500km by well-known reference distances.
    const distance = haversineDistanceKm(17.3843, 78.4583, 12.9716, 77.5946);
    expect(distance).toBeGreaterThan(480);
    expect(distance).toBeLessThan(520);
  });

  it('is symmetric regardless of argument order', () => {
    const a = haversineDistanceKm(17.3843, 78.4583, 12.9716, 77.5946);
    const b = haversineDistanceKm(12.9716, 77.5946, 17.3843, 78.4583);
    expect(a).toBeCloseTo(b, 10);
  });

  it('correctly distinguishes a point under 5km from one just over it', () => {
    const origin = { lat: 17.3843, lon: 78.4583 };
    // ~0.03 degrees of latitude is roughly 3.3km - comfortably under 5km.
    const near = haversineDistanceKm(origin.lat, origin.lon, origin.lat + 0.03, origin.lon);
    // ~0.07 degrees of latitude is roughly 7.8km - comfortably over 5km.
    const far = haversineDistanceKm(origin.lat, origin.lon, origin.lat + 0.07, origin.lon);

    expect(near).toBeLessThan(5);
    expect(far).toBeGreaterThan(5);
  });
});
