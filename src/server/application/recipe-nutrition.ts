import {
  MACROS,
  type NutritionDTO,
  type NutritionReason,
} from '../../shared/types/nutrition.types.js'

interface Food {
  code: string
  active: boolean
  version: string
  baseQuantity: number
  baseUnit: string
  import: { source: string; fileSha256: string }
  nutrients: {
    key: string
    unit: string
    status: string
    value: number | null
  }[]
}

interface Line {
  position?: number
  ciqualCode?: string | null
  quantity: number
  unit: string
  edibleMassG?: number | null
}

function contribution(
  line: Line,
  food: Food | undefined,
  macro: (typeof MACROS)[number],
): number | NutritionReason {
  if (!line.ciqualCode) return 'manual'
  if (!food) return 'unknown_food'
  if (!food.active) return 'inactive'
  const mass =
    line.unit === 'kg'
      ? line.quantity * 1000
      : line.unit === 'g'
        ? line.quantity
        : line.edibleMassG
  if (mass == null || mass <= 0) return 'unknown_mass'
  if (!Number.isFinite(mass)) return 'overflow'
  if (
    food.baseUnit !== 'g' ||
    !Number.isFinite(food.baseQuantity) ||
    food.baseQuantity <= 0
  )
    return 'invalid_basis'
  const nutrient = food.nutrients.find((n) => n.key === macro.key)
  if (!nutrient) return 'absent'
  if (nutrient.status === 'trace' || nutrient.status === 'less_than')
    return nutrient.status
  if (nutrient.status !== 'exact' || nutrient.value === null) return 'missing'
  if (nutrient.unit !== macro.unit) return 'invalid_basis'
  const value = (mass / food.baseQuantity) * nutrient.value
  return Number.isFinite(value) ? value : 'overflow'
}

export function calculateNutrition(
  lines: Line[],
  servings: number,
  foods: Food[],
): NutritionDTO {
  const byCode = new Map(foods.map((food) => [food.code, food]))
  return {
    lines: lines.map((line, index) => {
      const food = byCode.get(line.ciqualCode ?? '')
      return {
        position: line.position ?? index + 1,
        code: line.ciqualCode ?? null,
        source: food?.import.source ?? null,
        version: food?.version ?? null,
        importHash: food?.import.fileSha256 ?? null,
        active: food?.active ?? null,
      }
    }),
    macros: MACROS.map((macro) => {
      let knownSubtotal = 0
      const excluded: NutritionDTO['macros'][number]['excluded'] = []
      lines.forEach((line, index) => {
        const value = contribution(
          line,
          byCode.get(line.ciqualCode ?? ''),
          macro,
        )
        if (
          typeof value === 'string' ||
          !Number.isFinite(knownSubtotal + value)
        )
          excluded.push({
            position: line.position ?? index + 1,
            reason: typeof value === 'string' ? value : 'overflow',
          })
        else knownSubtotal += value
      })
      const total = lines.length && !excluded.length ? knownSubtotal : null
      return {
        key: macro.key,
        total,
        perServing: total !== null && servings >= 1 ? total / servings : null,
        knownSubtotal,
        calculatedLines: lines.length - excluded.length,
        totalLines: lines.length,
        excluded,
      }
    }),
  }
}
