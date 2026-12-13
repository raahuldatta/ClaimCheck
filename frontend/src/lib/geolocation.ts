export interface Coordinates {
  lat: number;
  lng: number;
}

export type GeolocationFailureReason = 'denied' | 'unavailable' | 'timeout';

/** Promise wrapper around the callback-based Geolocation API. Rejects with
    a GeolocationFailureReason rather than the raw GeolocationPositionError
    so callers (and tests) don't need to know that API's numeric codes. */
export function getCurrentPosition(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject('unavailable' satisfies GeolocationFailureReason);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => {
        if (error.code === error.PERMISSION_DENIED) reject('denied' satisfies GeolocationFailureReason);
        else if (error.code === error.TIMEOUT) reject('timeout' satisfies GeolocationFailureReason);
        else reject('unavailable' satisfies GeolocationFailureReason);
      },
      { timeout: 10_000, maximumAge: 5 * 60 * 1000 },
    );
  });
}
