import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// The default 1s is too tight when the machine is busy (build or e2e running alongside).
configure({ asyncUtilTimeout: 4000 })

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
})

// Base UI measures elements; jsdom has no ResizeObserver.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Base UI scrolls the active item into view; jsdom lacks it.
Element.prototype.scrollIntoView = () => {}
