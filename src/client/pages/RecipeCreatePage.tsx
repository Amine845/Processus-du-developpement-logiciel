import NutritionDisplay from '../features/recipes/NutritionDisplay'
import type { NutritionDTO } from '../../shared/types/nutrition.types'
import type { TagDTO } from '../../shared/types/tag.types'
import type { EquipmentDTO } from '../../shared/types/equipment.types'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import IngredientAutocomplete from '../features/ingredients/IngredientAutocomplete'
import {
  recipePayload,
  nutritionPayload,
  type IngredientDraft,
} from '../features/recipes/recipe-form'
import { RECIPE_UNITS, type RecipeUnit } from '../../shared/types/recipe.types'
import { recipesApi } from '../api/recipes.api'
import './recipe-editor.css'

export default function RecipeCreatePage() {
  const navigate = useNavigate()
  const nextId = useRef(2)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [servings, setServings] = useState('1')
  const [ingredients, setIngredients] = useState<IngredientDraft[]>([
    { id: 1, selection: null, quantity: '', unit: 'g' },
  ])
  const [preview, setPreview] = useState<{
    ingredients: IngredientDraft[]
    servings: string
    result: NutritionDTO | string
  } | null>(null)
  const latestPreview = useRef(0)
  async function previewNutrition() {
    const requestId = ++latestPreview.current
    try {
      const result = await recipesApi.previewNutrition(
        nutritionPayload({ ingredients, servings }),
      )
      if (requestId === latestPreview.current)
        setPreview({ ingredients, servings, result })
    } catch (cause) {
      if (requestId !== latestPreview.current) return
      setPreview({
        ingredients,
        servings,
        result: cause instanceof Error ? cause.message : 'Aperçu indisponible.',
      })
    }
  }
  const [steps, setSteps] = useState([{ id: 1, instruction: '' }])

  const [tagIds, setTagIds] = useState<number[]>([])
  const [equipmentIds, setEquipmentIds] = useState<number[]>([])
  const [catalogs, setCatalogs] = useState<{
    tags: TagDTO[]
    equipment: EquipmentDTO[]
  } | null>(null)
  const [catalogError, setCatalogError] = useState(false)
  const [catalogAttempt, setCatalogAttempt] = useState(0)

  useEffect(() => {
    let active = true
    Promise.all([recipesApi.getTags(), recipesApi.getEquipment()]).then(
      ([tags, equipment]) => {
        if (active) {
          setCatalogs({ tags, equipment })
          setCatalogError(false)
        }
      },
      () => {
        if (active) setCatalogError(true)
      },
    )
    return () => {
      active = false
    }
  }, [catalogAttempt])

  const toggleId = (ids: number[], id: number) =>
    ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]

  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)

  function changeLine(id: number, patch: Partial<IngredientDraft>) {
    setIngredients((lines) =>
      lines.map((line) => (line.id === id ? { ...line, ...patch } : line)),
    )
  }

  function moveStep(index: number, offset: number) {
    setSteps((current) => {
      const result = [...current]
      ;[result[index], result[index + offset]] = [
        result[index + offset],
        result[index],
      ]
      return result
    })
  }

  return (
    <form
      className="recipe-editor recipe-editor--modern"
      onSubmit={async (event) => {
        event.preventDefault()
        if (submitting.current) return
        setError('')
        try {
          const payload = recipePayload({
            title,
            description,
            servings,
            ingredients,
            steps,
            tagIds,
            equipmentIds,
          })

          submitting.current = true
          setSaving(true)
          const recipe = await recipesApi.create(payload)
          navigate(`/recipes/${recipe.id}`)
        } catch (cause) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Impossible d’enregistrer la recette.',
          )
        } finally {
          submitting.current = false
          setSaving(false)
        }
      }}
    >
      <header className="recipe-editor__header">
        <h2>Nouvelle recette</h2>
        <p className="recipe-editor__subtitle">
          Renseigne les informations, ingrédients et étapes de préparation.
        </p>
      </header>

      <fieldset disabled={saving} className="recipe-editor__fieldset">
        {/* SECTION 1 : INFORMATIONS GÉNÉRALES */}
        <section className="recipe-editor__card">
          <h3 className="recipe-editor__section-title">
            Informations générales
          </h3>

          <div className="recipe-editor__fields">
            <label className="recipe-editor__field">
              <span>Titre</span>
              <input
                value={title}
                maxLength={200}
                required
                placeholder="Ex. Velouté de patate douce"
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="recipe-editor__field">
              <span>Description (facultative)</span>
              <textarea
                value={description}
                maxLength={2000}
                rows={3}
                placeholder="Quelques mots sur la recette, astuces ou accompagnement…"
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <label className="recipe-editor__field recipe-editor__field--compact">
              <span>Portions</span>
              <input
                type="number"
                min="1"
                max="1000"
                step="1"
                required
                value={servings}
                onChange={(e) => setServings(e.target.value)}
              />
            </label>
          </div>
        </section>

        {/* SECTION 2 : TAGS & MATÉRIEL */}
        <section className="recipe-editor__card">
          {catalogError ? (
            <p role="alert" className="recipe-editor__catalog-error">
              Impossible de charger les tags et équipements.{' '}
              <button
                type="button"
                className="recipe-editor__link-btn"
                onClick={() => setCatalogAttempt((value) => value + 1)}
              >
                Réessayer le chargement
              </button>
            </p>
          ) : catalogs === null ? (
            <p role="status" className="recipe-editor__muted">
              Chargement des tags et équipements…
            </p>
          ) : null}

          <div className="recipe-editor__group">
            <h3 className="recipe-editor__section-title">Tags de la recette</h3>
            <div className="recipe-editor__chips">
              {catalogs && catalogs.tags.length === 0 && (
                <p className="recipe-editor__muted">Aucun tag disponible.</p>
              )}
              {(catalogs?.tags ?? []).map((tag) => {
                const active = tagIds.includes(tag.id)
                return (
                  <label
                    className={`recipe-choice recipe-choice--pill ${active ? 'is-active' : ''}`}
                    key={tag.id}
                  >
                    <input
                      type="checkbox"
                      className="recipe-choice__input"
                      checked={active}
                      onChange={() => setTagIds((ids) => toggleId(ids, tag.id))}
                    />
                    <span>{tag.label}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="recipe-editor__group">
            <h3 className="recipe-editor__section-title">Matériel requis</h3>
            <div className="recipe-editor__chips">
              {catalogs && catalogs.equipment.length === 0 && (
                <p className="recipe-editor__muted">
                  Aucun équipement disponible.
                </p>
              )}
              {(catalogs?.equipment ?? []).map((eq) => {
                const active = equipmentIds.includes(eq.id)
                return (
                  <label
                    className={`recipe-choice recipe-choice--badge ${active ? 'is-active' : ''}`}
                    key={eq.id}
                  >
                    <input
                      type="checkbox"
                      className="recipe-choice__input"
                      checked={active}
                      onChange={() =>
                        setEquipmentIds((ids) => toggleId(ids, eq.id))
                      }
                    />
                    <span>{eq.label}</span>
                  </label>
                )
              })}
            </div>
          </div>
        </section>

        {/* SECTION 3 : INGRÉDIENTS */}
        <section className="recipe-editor__section">
          <div className="recipe-editor__section-header">
            <h3 className="recipe-editor__section-title">Ingrédients</h3>
            <span className="recipe-editor__counter">
              {ingredients.length} / 100
            </span>
          </div>

          <div className="recipe-editor__list">
            {ingredients.map((line, index) => (
              <section className="recipe-editor__item-card" key={line.id}>
                <div className="recipe-editor__item-top">
                  <span className="recipe-editor__item-badge">
                    Ingrédient {index + 1}
                  </span>
                  <button
                    type="button"
                    className="recipe-editor__icon-btn recipe-editor__icon-btn--danger"
                    aria-label={`Retirer l’ingrédient ${index + 1}`}
                    title={`Retirer l’ingrédient ${index + 1}`}
                    onClick={() =>
                      setIngredients((lines) =>
                        lines.filter((l) => l.id !== line.id),
                      )
                    }
                  >
                    <Trash2 size={16} />
                    <span>Retirer</span>
                  </button>
                </div>

                <IngredientAutocomplete
                  label={`Ingrédient ${index + 1}`}
                  value={line.selection}
                  onChange={(selection) =>
                    changeLine(line.id, { selection, edibleMassG: undefined })
                  }
                  disabled={saving}
                />

                <div className="recipe-editor__qty-row">
                  <label className="recipe-editor__field">
                    <span>Quantité {index + 1}</span>
                    <input
                      aria-label={`Quantité ${index + 1}`}
                      type="number"
                      step="any"
                      min="0"
                      required
                      placeholder="Ex. 250"
                      value={line.quantity}
                      onChange={(e) =>
                        changeLine(line.id, {
                          quantity: e.target.value,
                          edibleMassG: undefined,
                        })
                      }
                    />
                  </label>

                  <label className="recipe-editor__field">
                    <span>Unité {index + 1}</span>
                    <select
                      value={line.unit}
                      onChange={(e) =>
                        changeLine(line.id, {
                          unit: e.target.value as RecipeUnit,
                          edibleMassG: undefined,
                        })
                      }
                    >
                      {RECIPE_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit === 'piece' ? 'pièce' : unit}
                        </option>
                      ))}
                    </select>
                  </label>
                  {['ml', 'l', 'piece'].includes(line.unit) && (
                    <label className="recipe-editor__field">
                      Masse comestible totale (g, facultatif)
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={line.edibleMassG ?? ''}
                        onChange={(e) =>
                          changeLine(line.id, { edibleMassG: e.target.value })
                        }
                      />
                    </label>
                  )}
                </div>
              </section>
            ))}
          </div>

          <button
            type="button"
            className="recipe-editor__add-btn"
            disabled={ingredients.length >= 100}
            onClick={() =>
              setIngredients((lines) => [
                ...lines,
                {
                  id: nextId.current++,
                  selection: null,
                  quantity: '',
                  unit: 'g',
                },
              ])
            }
          >
            <Plus size={18} />
            <span>Ajouter un ingrédient</span>
          </button>
          <button type="button" onClick={previewNutrition}>
            Estimer les apports
          </button>
          {preview?.ingredients === ingredients &&
            preview.servings === servings &&
            (typeof preview.result === 'string' ? (
              <p role="alert">{preview.result}</p>
            ) : (
              <NutritionDisplay
                nutrition={preview.result}
                servings={Number(servings)}
              />
            ))}
        </section>

        {/* SECTION 4 : PRÉPARATION */}
        <section className="recipe-editor__section">
          <div className="recipe-editor__section-header">
            <h3 className="recipe-editor__section-title">Préparation</h3>
            <span className="recipe-editor__counter">{steps.length} / 200</span>
          </div>

          <div className="recipe-editor__list">
            {steps.map((step, index) => (
              <section className="recipe-editor__item-card" key={step.id}>
                <div className="recipe-editor__item-top">
                  <span className="recipe-editor__item-badge">
                    Étape {index + 1}
                  </span>
                  <div className="recipe-editor__step-controls">
                    <button
                      type="button"
                      className="recipe-editor__icon-btn"
                      disabled={index === 0}
                      aria-label={`Monter l’étape ${index + 1}`}
                      title={`Monter l’étape ${index + 1}`}
                      onClick={() => moveStep(index, -1)}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      className="recipe-editor__icon-btn"
                      disabled={index === steps.length - 1}
                      aria-label={`Descendre l’étape ${index + 1}`}
                      title={`Descendre l’étape ${index + 1}`}
                      onClick={() => moveStep(index, 1)}
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      className="recipe-editor__icon-btn recipe-editor__icon-btn--danger"
                      aria-label={`Retirer l’étape ${index + 1}`}
                      title={`Retirer l’étape ${index + 1}`}
                      onClick={() =>
                        setSteps((current) =>
                          current.filter((s) => s.id !== step.id),
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <label className="recipe-editor__field">
                  <span className="sr-only">Étape {index + 1}</span>
                  <textarea
                    required
                    maxLength={2000}
                    rows={3}
                    placeholder={`Décris l’étape ${index + 1}…`}
                    value={step.instruction}
                    onChange={(e) =>
                      setSteps((current) =>
                        current.map((s) =>
                          s.id === step.id
                            ? { ...s, instruction: e.target.value }
                            : s,
                        ),
                      )
                    }
                  />
                </label>
              </section>
            ))}
          </div>

          <button
            type="button"
            className="recipe-editor__add-btn"
            disabled={steps.length >= 200}
            onClick={() =>
              setSteps((current) => [
                ...current,
                { id: nextId.current++, instruction: '' },
              ])
            }
          >
            <Plus size={18} />
            <span>Ajouter une étape</span>
          </button>
        </section>

        <p className="recipe-editor__disclaimer">
          Les valeurs CIQUAL affichées sont des références pour 100 g, pas un
          total nutritionnel de la recette. Un ingrédient manuel ne possède
          aucune valeur nutritionnelle associée.
        </p>

        {error && (
          <p role="alert" className="recipe-editor__error">
            {error}
          </p>
        )}

        <button type="submit" className="recipe-editor__submit">
          {saving ? 'Enregistrement…' : 'Enregistrer la recette'}
        </button>
      </fieldset>
    </form>
  )
}

export { RecipeCreatePage }
