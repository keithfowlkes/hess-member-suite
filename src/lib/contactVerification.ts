export function needsReplacementContact(status?: string | null): boolean {
  const normalized = (status || 'UNKNOWN').trim().toUpperCase();
  return normalized === 'UNVERIFIED' || normalized === 'NOT_FOUND' || normalized === 'UNKNOWN';
}
