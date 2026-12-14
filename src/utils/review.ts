import type { BlogDetail } from "~/generated/graphql";

/**
 * Builds the canonical remote object key for a Filestore key.
 */
export function keyRemoteObject(bucket: string, keyPath: string): string {
  return `dionysus:key:${bucket}/${keyPath}`;
}

/**
 * Reads review property values from a review detail.
 */
export function reviewValues(review: BlogDetail | null): Record<string, unknown> {
  if (review?.propertySet?.values && typeof review.propertySet.values === "object") {
    return review.propertySet.values as Record<string, unknown>;
  }
  return {};
}

/**
 * Parses a numeric property value.
 */
export function numberValue(values: Record<string, unknown>, key: string): number | null {
  const value = values[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/**
 * Parses a string property value.
 */
export function stringValue(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  return typeof value === "string" ? value : "";
}

/**
 * Parses an array property value into a comma-separated string.
 */
export function listValue(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  return Array.isArray(value) ? value.filter((item) => typeof item === "string").join(", ") : "";
}

/**
 * Parses comma-separated input into a trimmed string list.
 */
export function parseList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Builds a five-star display string from a rating and rating maximum.
 */
export function ratingStars(rating: number | null, ratingMax: number | null): string {
  if (rating == null) return "";
  const max = ratingMax && ratingMax > 0 ? ratingMax : 100;
  const filled = Math.max(0, Math.min(5, Math.round((rating / max) * 5)));
  return "★".repeat(filled) + "☆".repeat(5 - filled);
}
