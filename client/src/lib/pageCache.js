const memoryCache = new Map()

export function getCached(key, fallback) {
  if (memoryCache.has(key)) {
    return memoryCache.get(key)
  }
  try {
    const raw = window.sessionStorage.getItem(`md_cache_${key}`)
    if (raw) {
      const parsed = JSON.parse(raw)
      memoryCache.set(key, parsed)
      return parsed
    }
  } catch {
    // Ignore storage quota or serialization errors.
  }
  return fallback
}

export function setCached(key, value) {
  memoryCache.set(key, value)
  try {
    window.sessionStorage.setItem(`md_cache_${key}`, JSON.stringify(value))
  } catch {
    // Ignore storage quota or serialization errors.
  }
}
