import type {
  DietStatus,
  RecipeDietDTO,
} from '../../shared/types/recipe-diet.types.js'

/** Champs CIQUAL strictement nécessaires au calcul du régime alimentaire. */
export interface CiqualDietFood {
  code?: string
  name?: string
  category: string
  groupCode: string | null
  subgroupCode: string | null
  detailGroupCode: string | null
}

const UNKNOWN: RecipeDietDTO = {
  vegetarian: 'unknown',
  vegan: 'unknown',
}

function normalize(value: string | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr-FR')
}

function result(vegetarian: DietStatus, vegan: DietStatus): RecipeDietDTO {
  return { vegetarian, vegan }
}

/**
 * Déduit le profil d'un aliment à partir de sa classification CIQUAL déjà
 * enregistrée. Aucun tag Ingredient/Tag n'est consulté.
 *
 * Limite : CIQUAL classe les aliments par familles, pas selon la liste
 * exhaustive de leurs ingrédients. Les familles composées/mixtes restent donc
 * inconnues lorsqu'un code détaillé ne permet pas de conclure.
 */
export function classifyCiqualDiet(
  food: CiqualDietFood | null | undefined,
): RecipeDietDTO {
  if (!food) return { ...UNKNOWN }

  const group = food.groupCode ?? ''
  const subgroup = food.subgroupCode ?? ''
  const detail = food.detailGroupCode ?? ''
  const name = normalize(food.name)

  // Les plats CIQUAL sont traités avant les aliments simples : certains
  // sous-groupes détaillés identifient explicitement viande, poisson ou plat
  // végétarien, tandis que les familles générales restent ambiguës.
  if (food.category === 'prepared_dish') {
    if (group === '01' && subgroup === '0103') {
      if (['010301', '010302', '010303', '010304', '010305'].includes(detail)) {
        return result('no', 'no')
      }
      if (detail === '010308') return result('yes', 'no')
      if (['010306', '010307', '010309'].includes(detail)) {
        // Le groupe ne garantit pas l'absence de produits laitiers/œufs.
        return result('yes', 'unknown')
      }
    }

    if (group === '04' && subgroup === '0410') {
      // Les codes d'exception CIQUAL identifient les omelettes. Celle aux
      // lardons est non végétarienne ; les autres sont à base d'œufs.
      if (food.code === '22507') return result('no', 'no')
      if (food.code === '22511') return { ...UNKNOWN } // garnitures diverses
      return result('yes', 'no')
    }

    if (group === '05' && subgroup === '0502') {
      if (detail === '050205') return result('yes', 'yes') // dessert végétal
      if (detail === '050203') return result('yes', 'no') // dessert lacté
    }

    // Salades, soupes, pizzas, sandwichs, pâtisseries et autres préparations
    // peuvent contenir des ingrédients animaux non visibles dans le groupe.
    return { ...UNKNOWN }
  }

  if (food.category !== 'food' && food.category !== 'unclassified') {
    return { ...UNKNOWN }
  }

  // Groupe 04 : viandes, charcuteries, poissons, produits de la mer et œufs.
  if (group === '04') {
    if (
      ['0401', '0402', '0404', '0405', '0406', '0407', '0408', '0409'].includes(
        subgroup,
      )
    ) {
      return result('no', 'no')
    }
    if (subgroup === '0403') {
      // Le seul sous-groupe explicitement végétal est l'alternative végétale
      // aux charcuteries ; les autres sont des produits de viande.
      if (detail === '040309') return result('yes', 'yes')
      if (detail.startsWith('0403')) return result('no', 'no')
      return { ...UNKNOWN }
    }
    if (subgroup === '0410') {
      // Les œufs sont compatibles avec le végétarisme, pas avec le véganisme.
      return result('yes', 'no')
    }
    return { ...UNKNOWN }
  }

  // Une classification générale « unclassified » n'efface pas un code
  // CIQUAL qui identifie clairement viande, poisson ou œuf.
  if (food.category === 'unclassified') return { ...UNKNOWN }

  // Groupe 05 : laitages et alternatives végétales.
  if (group === '05') {
    if (subgroup === '0501' || subgroup === '0504') return result('yes', 'no')
    if (subgroup === '0502') {
      if (detail === '050205') return result('yes', 'yes')
      if (['050201', '050202'].includes(detail)) return result('yes', 'no')
      return { ...UNKNOWN }
    }
    if (subgroup === '0503') {
      if (detail === '050306') return result('yes', 'yes')
      if (['050301', '050302', '050303', '050304', '050305'].includes(detail)) {
        return result('yes', 'no')
      }
      return { ...UNKNOWN }
    }
    return { ...UNKNOWN }
  }

  // Huile de poisson : produit d'origine animale. Les autres huiles et
  // matières grasses ne sont pas classées comme animales par ce sous-groupe.
  if (group === '09') {
    if (subgroup === '0904') return result('no', 'no') // huiles de poissons
    if (subgroup === '0901') return result('yes', 'no') // beurres
    if (subgroup === '0902') return result('yes', 'yes') // huiles végétales
    if (subgroup === '0903' || subgroup === '0905')
      return result('yes', 'unknown')
  }

  // Le groupe 07 mélange sucres et miels : le code de groupe ne suffit pas.
  // Le libellé CIQUAL permet au moins de repérer explicitement le miel.
  if (group === '07' && subgroup === '0701') {
    if (/\bmiel\b|\bgele[e]? royale\b|\bpropolis\b/.test(name)) {
      return result('yes', 'no')
    }
    return result('yes', 'unknown')
  }

  // Détection de quelques ingrédients animaux identifiables dans le libellé,
  // même lorsqu'ils sont rangés dans une famille générique.
  if (
    /\bgelatine\b|\bgraisse animale\b|\bsaindoux\b|\bgraisse de canard\b|\bbouillon de (viande|volaille|poulet|boeuf|poisson)\b|\bextrait de viande\b/.test(
      name,
    )
  ) {
    return result('no', 'no')
  }
  if (/\bmiel\b|\bgele[e]? royale\b|\bpropolis\b/.test(name)) {
    return result('yes', 'no')
  }
  if (
    /\b(lait de vache|lait de chevre|lait de brebis|lait entier|lait demi-ecreme|lait ecreme|lait concentre|lait en poudre|beurre|creme|fromage|yaourt|petit-lait|lactoserum)\b/.test(
      name,
    )
  ) {
    return result('yes', 'no')
  }
  if (/\b(oeuf|ovoproduit|albumine)\b/.test(name)) {
    return result('yes', 'no')
  }

  // Selon la règle métier souhaitée : les aliments CIQUAL non classés dans
  // une famille explicitement animale sont végétariens. Le véganisme est
  // confirmé sauf pour les familles mixtes/à ingrédients cachés ci-dessus.
  return result('yes', 'yes')
}

function combine(statuses: DietStatus[]): DietStatus {
  if (statuses.length === 0) return 'unknown'
  if (statuses.includes('no')) return 'no'
  if (statuses.includes('unknown')) return 'unknown'
  return 'yes'
}

/** Un ingrédient manuel sans code CIQUAL produit un statut indéterminé. */
export function calculateRecipeDiet(
  foods: (CiqualDietFood | null | undefined)[],
): RecipeDietDTO {
  if (foods.length === 0) return { ...UNKNOWN }
  const profiles = foods.map(classifyCiqualDiet)
  return {
    vegetarian: combine(profiles.map((profile) => profile.vegetarian)),
    vegan: combine(profiles.map((profile) => profile.vegan)),
  }
}
