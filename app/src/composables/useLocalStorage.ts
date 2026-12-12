import { ref, watch, type Ref } from 'vue'

/**
 * A ref that is loaded from localStorage on creation and saved on every change.
 * - Merges stored objects with the defaults, so new fields you add later still get a value.
 * - Survives corrupt JSON, private mode and SSR (no `window`).
 * - Syncs between browser tabs via the `storage` event.
 */
export function useLocalStorage<T>(key: string, defaultValue: T): Ref<T> {
  const isBrowser = typeof window !== 'undefined'

  const read = (): T => {
    if (!isBrowser) return defaultValue
    try {
      const raw = window.localStorage.getItem(key)
      if (raw === null) return defaultValue
      const parsed = JSON.parse(raw) as T
      // Merge plain objects with defaults so missing keys are filled in
      if (isPlainObject(defaultValue) && isPlainObject(parsed)) {
        return { ...defaultValue, ...parsed }
      }
      return parsed
    } catch {
      return defaultValue
    }
  }

  const state = ref(read()) as Ref<T>

  watch(
    state,
    (value) => {
      if (!isBrowser) return
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch (err) {
        console.warn(`[useLocalStorage] Could not save "${key}"`, err)
      }
    },
    { deep: true },
  )

  // Keep other open tabs in sync
  if (isBrowser) {
    window.addEventListener('storage', (event) => {
      if (event.key === key) state.value = read()
    })
  }

  return state
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
