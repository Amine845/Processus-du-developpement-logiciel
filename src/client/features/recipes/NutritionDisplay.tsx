import {
  MACROS,
  type NutritionDTO,
  type NutritionReason,
} from '../../../shared/types/nutrition.types'

const format = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const reasons: Record<NutritionReason, string> = {
  manual: 'ingrédient manuel',
  unknown_food: 'code inconnu',
  inactive: 'aliment retiré',
  unknown_mass: 'masse inconnue',
  invalid_basis: 'base ou unité incompatible',
  absent: 'constituant absent',
  missing: 'valeur manquante',
  trace: 'trace',
  less_than: 'sous le seuil',
  overflow: 'dépassement numérique',
}

export default function NutritionDisplay({
  nutrition,
  servings,
}: {
  nutrition: NutritionDTO
  servings: number
}) {
  return (
    <section className="recipe-editor__card">
      <h3>Estimation nutritionnelle</h3>
      <p>Recette de référence pour {servings} portion(s).</p>
      <ul>
        {nutrition.macros.map((macro) => {
          const definition = MACROS.find((item) => item.key === macro.key)
          if (!definition) return null
          const { label, unit } = definition
          return (
            <li key={macro.key}>
              <strong>{label}</strong>
              {' — '}
              {macro.total !== null && macro.perServing !== null
                ? `${format.format(macro.total)} ${unit} au total · ${format.format(macro.perServing)} ${unit} par portion`
                : `total inconnu · sous-total connu : ${format.format(macro.knownSubtotal)} ${unit} (${macro.calculatedLines}/${macro.totalLines} lignes)`}
              {macro.excluded.length > 0 && (
                <small>
                  {' '}
                  ·{' '}
                  {macro.excluded
                    .map(
                      (line) =>
                        `Ligne ${line.position} : ${reasons[line.reason]}`,
                    )
                    .join(' · ')}
                </small>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
