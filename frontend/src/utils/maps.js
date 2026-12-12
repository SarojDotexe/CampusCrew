/**
 * Generates standard Google Maps URLs without requiring an API key.
 * Before mutual confirmation, only safe pickupPreview fields (landmark, city, state, pinCode)
 * are passed; full addresses are only encoded when authorized via pickupPoint.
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
  const query = buildExactLocationQuery(pickupPoint);
  if (!query) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildDirectionsUrl(pickupPoint) {
  const destination = buildExactLocationQuery(pickupPoint);
  if (!destination) return '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
