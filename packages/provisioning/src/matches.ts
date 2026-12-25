function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Whether `current` already holds everything `desired` asks for. A field of an object that only
 * Logto knows is left alone; a list must be the same, since an extra entry in one (a redirect
 * address, a sign-in method) is an access nobody declared.
 */
export function matches(current: unknown, desired: unknown): boolean {
  if (Array.isArray(desired)) {
    return (
      Array.isArray(current) &&
      current.length === desired.length &&
      desired.every((item, index) => matches(current[index], item))
    )
  }
  if (isRecord(desired)) {
    return (
      isRecord(current) &&
      Object.entries(desired).every(([key, value]) => matches(current[key], value))
    )
  }
  return Object.is(current, desired)
}
