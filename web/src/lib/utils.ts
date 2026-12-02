import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Our @theme steps (globals.css): without them twMerge reads `text-13` as a colour and drops it next to `text-brand`.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["xs-plus", "13", "15"], radius: ["tile"] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
