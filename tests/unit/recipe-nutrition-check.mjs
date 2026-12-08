import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateNutrition } from '../../dist-server/server/application/recipe-nutrition.js'

const food = {
  code: '1',
  version: '2025',
  active: true,
  baseQuantity: 100,
  baseUnit: 'g',
  import: { source: 'fixture', fileSha256: 'fixture-v1' },
  nutrients: [
    ['328', 'kcal', 200],
    ['25003', 'g', 10],
    ['31000', 'g', 20],
    ['40000', 'g', 8],
  ].map(([key, unit, value]) => ({ key, unit, value, status: 'exact' })),
}
const line = { ciqualCode: '1', quantity: 200, unit: 'g' }
const calc = (lines, row = food) => calculateNutrition(lines, 4, [row]).macros

test('totaux, portions, équivalence kg et masse de la ligne entière', () => {
  for (const item of [line, { ...line, quantity: 0.2, unit: 'kg' }]) {
    const macros = calc([item])
    assert.deepEqual(
      macros.map((m) => m.total),
      [400, 20, 40, 16],
    )
    assert.deepEqual(
      macros.map((m) => m.perServing),
      [100, 5, 10, 4],
    )
  }
  for (const unit of ['piece', 'ml', 'l']) {
    const item = { ...line, quantity: 2, unit }
    assert.deepEqual(
      calc([{ ...item, edibleMassG: 100 }]).map((m) => m.total),
      [200, 10, 20, 8],
    )
    assert.equal(calc([item])[0].excluded[0].reason, 'unknown_mass')
  }
})

test('couverture indépendante, zéro exact, données absentes et censurées', () => {
  const [energy, protein, carbs] = food.nutrients
  for (const status of ['missing', 'trace', 'less_than']) {
    const row = {
      ...food,
      nutrients: [{ ...energy, value: 0 }, { ...protein, status }, carbs],
    }
    const macros = calc([line], row)
    assert.deepEqual(
      macros.map((m) => m.total),
      [0, null, 40, null],
    )
    assert.equal(macros[1].excluded[0].reason, status)
    assert.equal(macros[3].excluded[0].reason, 'absent')
  }
  const [partial] = calc([line, { ...line, ciqualCode: null }])
  assert.deepEqual(
    [
      partial.total,
      partial.knownSubtotal,
      partial.calculatedLines,
      partial.totalLines,
    ],
    [null, 400, 1, 2],
  )
  assert.deepEqual(partial.excluded, [{ position: 2, reason: 'manual' }])
})

test('base réelle, retrait et dépassement', () => {
  assert.equal(calc([line], { ...food, baseQuantity: 50 })[0].total, 800)
  assert.equal(
    calc([line], { ...food, baseUnit: 'ml' })[0].excluded[0].reason,
    'invalid_basis',
  )
  assert.equal(
    calc([line], { ...food, active: false })[0].excluded[0].reason,
    'inactive',
  )
  const huge = { ...line, quantity: Number.MAX_VALUE, unit: 'kg' }
  assert.equal(calc([huge])[0].excluded[0].reason, 'overflow')
  const half = { ...line, quantity: 6e307 }
  const macro = calc([half, half])[0]
  assert.equal(macro.total, null)
  assert.equal(macro.excluded[0].reason, 'overflow')
  assert.ok(Number.isFinite(macro.knownSubtotal))
})
