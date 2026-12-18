import { SCORING_CONFIG } from "@/config/constants";

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function estimateEtaMinutes(
  distanceKm: number,
  averageSpeedKmh: number = SCORING_CONFIG.averageSpeedKmh,
  pickupPrepMinutes: number = SCORING_CONFIG.pickupPrepMinutes
): number {
  const safeSpeed = Math.max(1, averageSpeedKmh);
  const travelMinutes = (Math.max(0, distanceKm) / safeSpeed) * 60;
  return Math.round(pickupPrepMinutes + travelMinutes);
}
