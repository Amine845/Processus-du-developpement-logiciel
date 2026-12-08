export const MACROS = [
  { key: '328', label: 'Énergie', unit: 'kcal' },
  { key: '25003', label: 'Protéines', unit: 'g' },
  { key: '31000', label: 'Glucides', unit: 'g' },
  { key: '40000', label: 'Lipides', unit: 'g' },
] as const

export type NutritionReason =
  | 'manual'
  | 'unknown_food'
  | 'inactive'
  | 'unknown_mass'
  | 'invalid_basis'
  | 'absent'
  | 'missing'
  | 'trace'
  | 'less_than'
  | 'overflow'

export interface NutritionDTO {
  lines: {
    position: number
    code: string | null
    source: string | null
    version: string | null
    importHash: string | null
    active: boolean | null
  }[]
  macros: {
    key: string
    total: number | null
    perServing: number | null
    knownSubtotal: number
    calculatedLines: number
    totalLines: number
    excluded: { position: number; reason: NutritionReason }[]
  }[]
}
