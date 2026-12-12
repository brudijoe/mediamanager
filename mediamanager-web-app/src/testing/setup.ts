import { cleanup } from "@testing-library/react"
import "@testing-library/jest-dom/vitest"
import { afterEach } from "vitest"

// Same as index.html: the app always runs in dark mode, and the color tokens exist only there.
document.documentElement.classList.add("dark")

afterEach(cleanup)
