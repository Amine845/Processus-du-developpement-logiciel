/** Résultat d'une classification alimentaire calculée depuis les aliments CIQUAL. */
export type DietStatus = 'yes' | 'no' | 'unknown'

export interface RecipeDietDTO {
  vegetarian: DietStatus
  vegan: DietStatus
}
