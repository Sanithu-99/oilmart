/** Correct the historical import spelling while preserving existing filter URLs and IDs. */
export function publicBrandName(name: string) {
  return /^petrons$/i.test(name.trim()) ? "Petronas" : name;
}
