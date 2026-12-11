import NutritionDisplay from '../features/recipes/NutritionDisplay'
import CiqualNutrientPreview from '../features/ingredients/CiqualNutrientPreview'
import React, { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { recipesApi, ApiError, photoUrl } from '../api/recipes.api'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import {
  MAX_SERVINGS,
  MIN_SERVINGS,
  parsePositiveIntServings,
  scaleQuantity,
} from '../features/recipes/recipe-portions'
import type { RecipeDTO } from '../../shared/types/recipe.types'

interface DetailTagItem {
  label?: string
  name?: string
  key?: string
  tag?: { label?: string }
}

interface DetailEquipmentItem {
  label?: string
  name?: string
  key?: string
  equipment?: { label?: string }
}

type FlexibleRecipeDetail = RecipeDTO & {
  tags?: (string | DetailTagItem)[]
  recipeTagLinks?: (string | DetailTagItem)[]
  recipeEquipments?: (string | DetailEquipmentItem)[]
}

type LoadErrorKind = 'not_found' | 'server_error' | null

export const RecipeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [recipe, setRecipe] = useState<RecipeDTO | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [errorKind, setErrorKind] = useState<LoadErrorKind>(null)
  const [loadedId, setLoadedId] = useState<string | undefined>()
  const [retryCount, setRetryCount] = useState(0)

  const [servingsOverride, setServingsOverride] = useState<{
    recipeId: number
    servings: number
    inputText: string
  } | null>(null)

  const numericId = Number(id)
  const isInvalidId = !id || !Number.isInteger(numericId) || numericId <= 0

  useEffect(() => {
    if (isInvalidId) {
      return
    }
    let active = true
    recipesApi.getById(numericId).then(
      (data) => {
        if (!active) return
        setRecipe(data)
        setErrorKind(null)
        setLoadedId(id)
      },
      (err) => {
        if (!active) return
        if (err instanceof ApiError && err.code === 'RECIPE_NOT_FOUND') {
          setErrorKind('not_found')
        } else {
          setErrorKind('server_error')
        }
        setLoadedId(id)
      },
    )
    return () => {
      active = false
    }
  }, [id, numericId, isInvalidId, retryCount])

  const handleRetry = () => {
    setLoadedId(undefined)
    setErrorKind(null)
    setRetryCount((count) => count + 1)
  }

  const openConfirm = () => {
    setDeleteError(null)
    setConfirmOpen(true)
  }

  const handleDelete = async () => {
    if (!recipe) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await recipesApi.delete(recipe.id)
      navigate('/recipes', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RECIPE_NOT_FOUND') {
        navigate('/recipes', { replace: true })
        return
      }
      setDeleteError(
        err instanceof ApiError && err.code === 'NETWORK_ERROR'
          ? 'Serveur injoignable. Réessaie dans un instant.'
          : 'La suppression a échoué. Réessaie.',
      )
      setDeleting(false)
    }
  }

  if (isInvalidId || (loadedId === id && errorKind === 'not_found')) {
    return (
      <div
        role="alert"
        style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}
      >
        <h2 style={{ fontSize: 'var(--text-xl)', marginBottom: '8px' }}>
          Recette introuvable
        </h2>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '16px' }}>
          Cette recette n’existe pas ou a été supprimée.
        </p>
        <Link
          to="/recipes"
          style={{
            display: 'inline-block',
            padding: '10px 16px',
            borderRadius: 8,
            background: 'var(--color-accent)',
            color: 'white',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Retour aux recettes
        </Link>
      </div>
    )
  }

  if (loadedId !== id) {
    return (
      <p
        role="status"
        style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}
      >
        Chargement…
      </p>
    )
  }

  if (errorKind === 'server_error' || !recipe) {
    return (
      <div
        role="alert"
        style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}
      >
        <h2 style={{ fontSize: 'var(--text-xl)', marginBottom: '8px' }}>
          Impossible de charger la recette
        </h2>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '16px' }}>
          Une erreur serveur ou réseau s’est produite.
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleRetry}
            style={{
              padding: '10px 16px',
              borderRadius: 8,
              border: 'none',
              background: 'var(--color-accent)',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Réessayer
          </button>
          <Link
            to="/recipes"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '10px 16px',
              borderRadius: 8,
              border: '1px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text)',
              textDecoration: 'none',
              fontWeight: 500,
            }}
          >
            Retour aux recettes
          </Link>
        </div>
      </div>
    )
  }

  const activeOverride =
    servingsOverride && servingsOverride.recipeId === recipe.id
      ? servingsOverride
      : null
  const targetServings = activeOverride
    ? activeOverride.servings
    : recipe.servings
  const servingsInput = activeOverride
    ? activeOverride.inputText
    : String(recipe.servings)
  const isServingsInvalid = parsePositiveIntServings(servingsInput) === null

  const updateServings = (nextServings: number) => {
    const clamped = Math.min(
      MAX_SERVINGS,
      Math.max(MIN_SERVINGS, Math.trunc(nextServings)),
    )
    setServingsOverride({
      recipeId: recipe.id,
      servings: clamped,
      inputText: String(clamped),
    })
  }

  const detail = recipe as FlexibleRecipeDetail

  // Extraction défensive des tags et équipements
  const rawTags =
    detail.recipeTags || detail.tags || detail.recipeTagLinks || []
  const tagsList: string[] = rawTags
    .map((t) => {
      if (typeof t === 'string') return t
      if (t.label) return t.label
      if ('tag' in t && t.tag?.label) return t.tag.label
      if ('name' in t && t.name) return t.name
      if (t.key) return t.key
      return ''
    })
    .filter(Boolean)

  const rawEquipment = detail.equipment || detail.recipeEquipments || []
  const equipmentList: string[] = rawEquipment
    .map((e) => {
      if (typeof e === 'string') return e
      if (e.label) return e.label
      if ('equipment' in e && e.equipment?.label) return e.equipment.label
      if ('name' in e && e.name) return e.name
      if (e.key) return e.key
      return ''
    })
    .filter(Boolean)

  const sortedIngredients = [...recipe.ingredients].sort(
    (a, b) => a.position - b.position,
  )
  const sortedSteps = [...recipe.steps].sort((a, b) => a.position - b.position)

  return (
    <article
      style={{
        maxWidth: '600px',
        margin: '0 auto',
        padding: '20px 20px 96px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        <Link
          to="/recipes"
          style={{
            textDecoration: 'underline',
            color: 'var(--color-text-muted)',
          }}
        >
          ← Retour aux recettes
        </Link>
        <button
          type="button"
          onClick={openConfirm}
          style={{
            color: '#b91c1c',
            border: '1px solid #b91c1c',
            background: 'transparent',
            borderRadius: 8,
            padding: '8px 12px',
            cursor: 'pointer',
            fontSize: 'var(--text-sm)',
            fontWeight: 500,
          }}
        >
          Supprimer la recette
        </button>
      </div>

      {recipe.photoId && (
        <img
          src={photoUrl(recipe.photoId)}
          alt={`Photo de ${recipe.title}`}
          style={{
            width: '100%',
            maxHeight: 320,
            objectFit: 'cover',
            borderRadius: 12,
            marginBottom: 20,
          }}
        />
      )}

      <h2
        style={{
          fontSize: 'var(--text-2xl)',
          marginBottom: '8px',
          overflowWrap: 'anywhere',
        }}
      >
        {recipe.title}
      </h2>

      {/* AFFICHAGE DES TAGS DE LA BDD */}
      {tagsList.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          {tagsList.map((tagLabel, idx) => (
            <span
              key={idx}
              style={{
                background: 'var(--color-accent)',
                color: 'white',
                padding: '4px 12px',
                borderRadius: '999px',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              {tagLabel}
            </span>
          ))}
        </div>
      )}

      {recipe.diet && (
        <div
          aria-label="Régimes alimentaires calculés automatiquement"
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          {(['vegetarian', 'vegan'] as const).map((key) => {
            const status = recipe.diet?.[key] ?? 'unknown'
            const label = key === 'vegetarian' ? 'Végétarien' : 'Végan'
            const statusLabel =
              status === 'yes'
                ? label
                : status === 'no'
                  ? `Non ${label.toLowerCase()}`
                  : `${label} : à vérifier`
            const background =
              status === 'yes'
                ? 'var(--color-success, #16803c)'
                : status === 'no'
                  ? 'var(--color-danger, #b42318)'
                  : 'var(--color-border)'
            return (
              <span
                key={key}
                title="Calculé à partir des groupes et sous-groupes CIQUAL des ingrédients"
                style={{
                  background,
                  color: status === 'unknown' ? 'var(--color-text)' : 'white',
                  padding: '4px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {statusLabel}
              </span>
            )
          })}
        </div>
      )}

      {recipe.description && (
        <p
          style={{
            color: 'var(--color-text-muted)',
            fontSize: 'var(--text-base)',
            marginBottom: '16px',
          }}
        >
          {recipe.description}
        </p>
      )}

      {/* SÉLECTEUR DE PORTIONS DYNAMIQUE */}
      <div
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          padding: '16px',
          marginBottom: '24px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <label
              htmlFor="recipe-servings-input"
              style={{ fontWeight: 600, display: 'block' }}
            >
              Nombre de personnes
            </label>
            <span
              style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-muted)',
              }}
            >
              Recette prévue pour {recipe.servings} portion(s)
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              aria-label="Diminuer le nombre de personnes"
              disabled={targetServings <= MIN_SERVINGS}
              onClick={() => updateServings(targetServings - 1)}
              style={{
                minWidth: '40px',
                minHeight: '40px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-background)',
                color: 'var(--color-text)',
                fontSize: '1.1rem',
                fontWeight: 600,
                cursor:
                  targetServings <= MIN_SERVINGS ? 'not-allowed' : 'pointer',
                opacity: targetServings <= MIN_SERVINGS ? 0.45 : 1,
              }}
            >
              −
            </button>

            <input
              id="recipe-servings-input"
              type="number"
              inputMode="numeric"
              min={MIN_SERVINGS}
              max={MAX_SERVINGS}
              step={1}
              value={servingsInput}
              onChange={(e) => {
                const raw = e.target.value
                const parsed = parsePositiveIntServings(raw)
                setServingsOverride({
                  recipeId: recipe.id,
                  servings: parsed ?? targetServings,
                  inputText: raw,
                })
              }}
              onBlur={() => updateServings(targetServings)}
              style={{
                width: '72px',
                minHeight: '40px',
                textAlign: 'center',
                padding: '6px 8px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-background)',
                color: 'var(--color-text)',
                fontSize: 'var(--text-base)',
                fontWeight: 600,
              }}
            />

            <button
              type="button"
              aria-label="Augmenter le nombre de personnes"
              disabled={targetServings >= MAX_SERVINGS}
              onClick={() => updateServings(targetServings + 1)}
              style={{
                minWidth: '40px',
                minHeight: '40px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-background)',
                color: 'var(--color-text)',
                fontSize: '1.1rem',
                fontWeight: 600,
                cursor:
                  targetServings >= MAX_SERVINGS ? 'not-allowed' : 'pointer',
                opacity: targetServings >= MAX_SERVINGS ? 0.45 : 1,
              }}
            >
              +
            </button>

            {targetServings !== recipe.servings && (
              <button
                type="button"
                onClick={() => setServingsOverride(null)}
                style={{
                  minHeight: '40px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--color-border)',
                  background: 'transparent',
                  color: 'var(--color-text-muted)',
                  fontSize: 'var(--text-sm)',
                  cursor: 'pointer',
                }}
              >
                Réinitialiser
              </button>
            )}
          </div>
        </div>

        {isServingsInvalid && (
          <p
            role="status"
            style={{
              margin: '8px 0 0',
              fontSize: 'var(--text-sm)',
              color: '#b91c1c',
            }}
          >
            Indique un nombre entier strictement positif (minimum 1).
          </p>
        )}
      </div>

      {/* AFFICHAGE DES ÉQUIPEMENTS DE LA BDD */}
      {equipmentList.length > 0 && (
        <div style={{ marginBottom: '32px' }}>
          <h3 style={{ fontSize: '1.2rem', marginBottom: '12px' }}>
            Matériel requis
          </h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {equipmentList.map((eqLabel, idx) => (
              <span
                key={idx}
                style={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text)',
                }}
              >
                {eqLabel}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* INGRÉDIENTS */}
      <div style={{ marginBottom: '32px' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '16px' }}>
          Ingrédients
        </h3>
        {sortedIngredients.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>
            Aucun ingrédient renseigné.
          </p>
        ) : (
          <ul
            style={{
              listStyle: 'none',
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {sortedIngredients.map((ing) => {
              const displayedQty = scaleQuantity(
                ing.quantity,
                recipe.servings,
                targetServings,
              )
              return (
                <li
                  key={ing.position}
                  style={{
                    background: 'var(--color-surface)',
                    padding: '16px',
                    borderRadius: '8px',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 'var(--text-base)',
                      marginBottom: '8px',
                    }}
                  >
                    {displayedQty} {ing.unit} de {ing.canonicalName}
                  </div>

                  {ing.ciqualCode ? (
                    <div
                      style={{
                        fontSize: 'var(--text-sm)',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      <p style={{ marginBottom: '8px' }}>
                        CIQUAL — code {ing.ciqualCode}
                      </p>
                      <CiqualNutrientPreview code={ing.ciqualCode} />
                    </div>
                  ) : (
                    <p
                      style={{
                        fontSize: 'var(--text-sm)',
                        color: 'var(--color-text-muted)',
                        fontStyle: 'italic',
                      }}
                    >
                      Ingrédient manuel — aucune donnée nutritionnelle associée.
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* PRÉPARATION */}
      <div style={{ marginBottom: '32px' }}>
        <h3 style={{ fontSize: '1.2rem', marginBottom: '16px' }}>
          Préparation
        </h3>
        {sortedSteps.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>
            Aucune étape renseignée.
          </p>
        ) : (
          <ol
            style={{
              paddingLeft: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {sortedSteps.map((step) => (
              <li key={step.position} style={{ lineHeight: '1.6' }}>
                {step.instruction}
              </li>
            ))}
          </ol>
        )}
      </div>

      {recipe.nutrition && (
        <NutritionDisplay
          nutrition={recipe.nutrition}
          servings={recipe.servings}
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Supprimer cette recette ?"
        message={`« ${recipe.title} » sera supprimée définitivement, avec ses ingrédients et ses étapes.`}
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!deleting) setConfirmOpen(false)
        }}
      />
    </article>
  )
}

export default RecipeDetailPage
