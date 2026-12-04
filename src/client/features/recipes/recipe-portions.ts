export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 1000

export function parsePositiveIntServings(raw: string): number | null {
  const trimmed = raw.trim()
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return null
  }
  const value = Number(trimmed)
  if (
    !Number.isSafeInteger(value) ||
    value < MIN_SERVINGS ||
    value > MAX_SERVINGS
  ) {
    return null
  }
  return value
}

export function scaleQuantity(
  baseQuantity: number,
  baseServings: number,
  targetServings: number,
): number {
  if (
    !Number.isFinite(baseQuantity) ||
    !Number.isInteger(baseServings) ||
    baseServings < MIN_SERVINGS ||
    !Number.isInteger(targetServings) ||
    targetServings < MIN_SERVINGS
  ) {
    return baseQuantity
  }

  // Garantit le retour exact aux quantités enregistrées sans perte d'arrondi
  if (targetServings === baseServings) {
    return baseQuantity
  }

  const scaled = (baseQuantity * targetServings) / baseServings
  return Number(scaled.toFixed(4))
}
