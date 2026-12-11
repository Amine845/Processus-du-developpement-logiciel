import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  calculateRecipeDiet,
  classifyCiqualDiet,
} from '../../dist-server/server/application/recipe-diet.js'

const food = (overrides = {}) => ({
  code: 'TEST',
  name: 'Aliment de test',
  category: 'food',
  groupCode: '02',
  subgroupCode: '0201',
  detailGroupCode: '020101',
  ...overrides,
})

test('aliments végétaux CIQUAL : végétariens et végans', () => {
  assert.deepEqual(classifyCiqualDiet(food()), {
    vegetarian: 'yes',
    vegan: 'yes',
  })
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        groupCode: '04',
        subgroupCode: '0403',
        detailGroupCode: '040309',
      }),
    ),
    { vegetarian: 'yes', vegan: 'yes' },
  )
})

test('viandes, poissons et huiles de poisson : ni végétariens ni végans', () => {
  for (const [groupCode, subgroupCode] of [
    ['04', '0401'],
    ['04', '0402'],
    ['04', '0405'],
    ['04', '0407'],
    ['09', '0904'],
  ]) {
    assert.deepEqual(classifyCiqualDiet(food({ groupCode, subgroupCode })), {
      vegetarian: 'no',
      vegan: 'no',
    })
  }
})

test('œufs et produits laitiers : végétariens mais non végans', () => {
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        groupCode: '04',
        subgroupCode: '0410',
        detailGroupCode: '041001',
      }),
    ),
    { vegetarian: 'yes', vegan: 'no' },
  )
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        groupCode: '05',
        subgroupCode: '0501',
        detailGroupCode: '050101',
      }),
    ),
    { vegetarian: 'yes', vegan: 'no' },
  )
  assert.deepEqual(
    classifyCiqualDiet(
      food({ groupCode: '09', subgroupCode: '0901', name: 'Beurre' }),
    ),
    { vegetarian: 'yes', vegan: 'no' },
  )
})

test('miel : végétarien mais non végan', () => {
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        groupCode: '07',
        subgroupCode: '0701',
        name: 'Miel toutes fleurs',
      }),
    ),
    { vegetarian: 'yes', vegan: 'no' },
  )
})

test('alternatives végétales laitières : végétariennes et véganes', () => {
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        groupCode: '05',
        subgroupCode: '0503',
        detailGroupCode: '050306',
      }),
    ),
    { vegetarian: 'yes', vegan: 'yes' },
  )
})

test('plats CIQUAL identifiés par groupe détaillé', () => {
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        category: 'prepared_dish',
        groupCode: '01',
        subgroupCode: '0103',
        detailGroupCode: '010301',
      }),
    ),
    { vegetarian: 'no', vegan: 'no' },
  )
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        category: 'prepared_dish',
        groupCode: '01',
        subgroupCode: '0103',
        detailGroupCode: '010308',
      }),
    ),
    { vegetarian: 'yes', vegan: 'no' },
  )
  assert.deepEqual(
    classifyCiqualDiet(
      food({
        category: 'prepared_dish',
        groupCode: '01',
        subgroupCode: '0101',
        detailGroupCode: '000000',
      }),
    ),
    { vegetarian: 'unknown', vegan: 'unknown' },
  )
})

test('omelettes CIQUAL : œuf végétarien, lardons non végétariens', () => {
  const omelette = (code) =>
    food({
      code,
      category: 'prepared_dish',
      groupCode: '04',
      subgroupCode: '0410',
      detailGroupCode: '041003',
    })
  assert.deepEqual(classifyCiqualDiet(omelette('22500')), {
    vegetarian: 'yes',
    vegan: 'no',
  })
  assert.deepEqual(classifyCiqualDiet(omelette('22507')), {
    vegetarian: 'no',
    vegan: 'no',
  })
  assert.deepEqual(classifyCiqualDiet(omelette('22511')), {
    vegetarian: 'unknown',
    vegan: 'unknown',
  })
})

test('unclassified, plat mixte et ingrédient manuel restent à vérifier', () => {
  assert.deepEqual(classifyCiqualDiet(food({ category: 'unclassified' })), {
    vegetarian: 'unknown',
    vegan: 'unknown',
  })
  assert.deepEqual(
    classifyCiqualDiet(
      food({ category: 'unclassified', groupCode: '04', subgroupCode: '0409' }),
    ),
    { vegetarian: 'no', vegan: 'no' },
  )
  assert.deepEqual(calculateRecipeDiet([null]), {
    vegetarian: 'unknown',
    vegan: 'unknown',
  })
})

test('agrégation : un ingrédient incompatible rend la recette incompatible', () => {
  const carrot = food()
  const egg = food({ groupCode: '04', subgroupCode: '0410' })
  const chicken = food({ groupCode: '04', subgroupCode: '0401' })

  assert.deepEqual(calculateRecipeDiet([carrot, egg]), {
    vegetarian: 'yes',
    vegan: 'no',
  })
  assert.deepEqual(calculateRecipeDiet([carrot, chicken, null]), {
    vegetarian: 'no',
    vegan: 'no',
  })
  assert.deepEqual(calculateRecipeDiet([carrot, null]), {
    vegetarian: 'unknown',
    vegan: 'unknown',
  })
})
