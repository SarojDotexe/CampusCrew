/**
 * Generates and parses standard Google Maps URLs without requiring an API key.
 * Before mutual confirmation, only safe pickupPreview fields (landmark, city, state, pinCode)
 * are passed; full addresses, Maps URLs, and coordinates are only encoded when authorized.
 */
export function buildApproximateLocationQuery(pickupPreview) {
  if (!pickupPreview || typeof pickupPreview !== 'object') return '';
  const parts = [
    pickupPreview.locationName,
    pickupPreview.city,
    pickupPreview.state,
    pickupPreview.pinCode,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  return parts.join(', ');
}

export function buildExactLocationQuery(pickupPoint) {
  if (!pickupPoint || typeof pickupPoint !== 'object') return '';
  const parts = [
    pickupPoint.locationName,
    pickupPoint.address,
    pickupPoint.city,
    pickupPoint.state,
    pickupPoint.pinCode,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  return parts.join(', ');
}

export function buildApproximateMapsUrl(pickupPreview) {
  const query = buildApproximateLocationQuery(pickupPreview);
  if (!query) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildExactMapsSearchUrl(pickupPoint) {
  if (pickupPoint?.googleMapsUrl && isValidGoogleMapsUrl(pickupPoint.googleMapsUrl)) {
    return pickupPoint.googleMapsUrl;
  }
  if (
    pickupPoint?.coordinates &&
    Number.isFinite(pickupPoint.coordinates.lat) &&
    Number.isFinite(pickupPoint.coordinates.lng)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${pickupPoint.coordinates.lat},${pickupPoint.coordinates.lng}`;
  }
  const query = buildExactLocationQuery(pickupPoint);
  if (!query) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildDirectionsUrl(pickupPoint) {
  if (
    pickupPoint?.coordinates &&
    Number.isFinite(pickupPoint.coordinates.lat) &&
    Number.isFinite(pickupPoint.coordinates.lng)
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${pickupPoint.coordinates.lat},${pickupPoint.coordinates.lng}`;
  }
  const destination = buildExactLocationQuery(pickupPoint);
  if (!destination) return '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export function isValidGoogleMapsUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return true;
    if (host === 'goo.gl') return parsed.pathname.startsWith('/maps');
    return (
      host === 'maps.google.com' ||
      host.startsWith('maps.google.') ||
      ((host === 'google.com' || host === 'www.google.com' || host.startsWith('www.google.')) &&
        parsed.pathname.startsWith('/maps'))
    );
  } catch {
    return false;
  }
}

export function parseGoogleMapsUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  const empty = { valid: false, isShortLink: false, coordinates: null, placeName: '' };
  if (!trimmed || !isValidGoogleMapsUrl(trimmed)) return empty;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return empty;
  }

  const host = parsed.hostname.toLowerCase();
  const isShortLink = host === 'maps.app.goo.gl' || host === 'goo.gl';

  let placeName = '';
  const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
  if (placeMatch?.[1]) {
    try {
      placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    } catch {
      placeName = placeMatch[1].replace(/\+/g, ' ').trim();
    }
  }

  let coordinates = null;
  const fullHref = parsed.href;
  const pinMatch = fullHref.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  const atMatch = fullHref.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  const qParam =
    parsed.searchParams.get('q') ||
    parsed.searchParams.get('query') ||
    parsed.searchParams.get('ll') ||
    '';
  const qCoordMatch = qParam.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);

  if (pinMatch) {
    coordinates = { lat: Number(pinMatch[1]), lng: Number(pinMatch[2]) };
  } else if (qCoordMatch) {
    coordinates = { lat: Number(qCoordMatch[1]), lng: Number(qCoordMatch[2]) };
  } else if (atMatch) {
    coordinates = { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };
  } else if (!placeName && qParam && !qCoordMatch) {
    placeName = qParam.trim();
  }

  if (
    coordinates &&
    (!Number.isFinite(coordinates.lat) ||
      !Number.isFinite(coordinates.lng) ||
      coordinates.lat < -90 ||
      coordinates.lat > 90 ||
      coordinates.lng < -180 ||
      coordinates.lng > 180)
  ) {
    coordinates = null;
  }

  return {
    valid: true,
    isShortLink,
    coordinates,
    placeName,
  };
}

/**
 * Optional keyless reverse geocoding via OpenStreetMap Nominatim to pre-fill address fields
 * from coordinates obtained via GPS or a pasted Google Maps link. Never throws on failure.
 */
export async function reverseGeocodeCoordinates(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&addressdetails=1`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.suburb ||
      addr.county ||
      addr.state_district ||
      '';
    const state = addr.state || '';
    const pinCode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);
    const locationName =
      data?.name ||
      addr.amenity ||
      addr.building ||
      addr.university ||
      addr.college ||
      addr.neighbourhood ||
      addr.suburb ||
      addr.road ||
      '';
    const streetParts = [
      addr.house_number,
      addr.building,
      addr.road || addr.pedestrian || addr.footway,
      addr.neighbourhood || addr.suburb,
    ]
      .map((v) => String(v || '').trim())
      .filter(Boolean);
    const fullAddress =
      streetParts.length > 0 ? streetParts.join(', ') : String(data?.display_name || '').slice(0, 300);

    return {
      locationName: String(locationName).trim(),
      address: String(fullAddress).trim(),
      city: String(city).trim(),
      state: String(state).trim(),
      pinCode,
    };
  } catch {
    return null;
  }
}
