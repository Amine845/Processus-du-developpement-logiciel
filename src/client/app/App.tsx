import { useState, useEffect } from 'react'
import {
  HashRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Layout } from '../components/layout/layout'

import { RecipeCreatePage } from '../pages/RecipeCreatePage'
import { RecipeCard } from '../components/recipe/RecipeCard'
import { RecipeDetailPage } from '../pages/RecipeDetailPage.tsx'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { ShoppingListPage } from '../pages/ShoppingListPage'

import { recipesApi, ApiError, photoUrl } from '../api/recipes.api.ts'
import type { RecipeDietDTO } from '../../shared/types/recipe-diet.types'
import type { RecipeSummaryDTO } from '../../shared/types/recipe.types'
import type { TagDTO } from '../../shared/types/tag.types'
import type { EquipmentDTO } from '../../shared/types/equipment.types'

interface FlexibleTag {
  id?: number
  tagId?: number
  label?: string
  tag?: { id?: number; label?: string }
}

interface FlexibleEquipment {
  id?: number
  equipmentId?: number
  label?: string
  equipment?: { id?: number; label?: string }
}

interface FlexibleIngredient {
  id?: number
  ingredientId?: number
  name?: string
  customName?: string
  canonicalName?: string
  ciqualFood?: { name?: string }
  food?: { name?: string }
  ingredient?: { name?: string; canonicalName?: string }
}

type FlexibleRecipe = RecipeSummaryDTO & {
  ingredients?: FlexibleIngredient[]
  tags?: (number | FlexibleTag)[]
  recipeTags?: (number | FlexibleTag)[]
  equipment?: (number | FlexibleEquipment)[]
  recipeEquipments?: (number | FlexibleEquipment)[]
}

type DietFilter = 'all' | 'vegetarian' | 'vegan' | 'nonVegetarian' | 'unknown'

function matchesDiet(diet: RecipeDietDTO | undefined, filter: DietFilter) {
  if (filter === 'all') return true
  if (filter === 'nonVegetarian') return diet?.vegetarian === 'no'
  if (filter === 'unknown') {
    return !diet || diet.vegetarian === 'unknown' || diet.vegan === 'unknown'
  }
  return diet?.[filter] === 'yes'
}

const normalizeText = (value: string) =>
  value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const RecipesPage = () => {
  const navigate = useNavigate()

  const [recipes, setRecipes] = useState<FlexibleRecipe[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  // --- CATALOGUES DYNAMIQUES DE LA BDD ---
  const [tagsCatalog, setTagsCatalog] = useState<TagDTO[]>([])
  const [equipmentCatalog, setEquipmentCatalog] = useState<EquipmentDTO[]>([])

  // --- ÉTATS DES FILTRES ---
  const [searchQuery, setSearchQuery] = useState('')
  const [dietFilter, setDietFilter] = useState<DietFilter>('all')
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([])
  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState<number[]>([])
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  const [pendingDelete, setPendingDelete] = useState<RecipeSummaryDTO | null>(
    null,
  )
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const loadAllData = async () => {
      try {
        const [recipesData, tagsData, equipmentData] = await Promise.all([
          recipesApi.getAll(),
          recipesApi.getTags(),
          recipesApi.getEquipment(),
        ])

        const hydratedRecipes = await Promise.all(
          (recipesData as FlexibleRecipe[]).map(async (recipe) => {
            if (recipe.ingredients && recipe.ingredients.length > 0) {
              return recipe
            }
            try {
              const detail = await recipesApi.getById(Number(recipe.id))
              return {
                ...recipe,
                ingredients: detail.ingredients,
              } as FlexibleRecipe
            } catch {
              return recipe
            }
          }),
        )

        if (!active) return
        setRecipes(hydratedRecipes)
        setTagsCatalog(tagsData)
        setEquipmentCatalog(equipmentData)
      } catch (err) {
        if (!active) return
        setError(
          err instanceof ApiError && err.code === 'NETWORK_ERROR'
            ? 'Serveur injoignable. Vérifie qu’il est lancé.'
            : 'Impossible de charger les données.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadAllData()
    return () => {
      active = false
    }
  }, [retryCount])

  const handleRetry = () => {
    setError(null)
    setLoading(true)
    setRetryCount((c) => c + 1)
  }

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    dietFilter !== 'all' ||
    selectedTagIds.length > 0 ||
    selectedEquipmentIds.length > 0

  const resetFilters = () => {
    setSearchQuery('')
    setDietFilter('all')
    setSelectedTagIds([])
    setSelectedEquipmentIds([])
  }

  // --- FILTRAGE DYNAMIQUE INSENSIBLE À LA CASSE ET AUX ACCENTS ---
  const filteredRecipes = recipes.filter((recipe: FlexibleRecipe) => {
    const term = normalizeText(searchQuery)

    let textMatch = true
    if (term) {
      const matchTitle = normalizeText(recipe.title || '').includes(term)
      const matchDescription = normalizeText(recipe.description || '').includes(
        term,
      )

      const matchIngredients =
        recipe.ingredients?.some((ing: FlexibleIngredient) => {
          const name =
            ing.name ||
            ing.customName ||
            ing.canonicalName ||
            ing.ciqualFood?.name ||
            ing.food?.name ||
            ing.ingredient?.name ||
            ing.ingredient?.canonicalName ||
            ''
          return normalizeText(name).includes(term)
        }) ?? false

      const matchTags = (recipe.recipeTags || recipe.tags || []).some((t) => {
        if (typeof t === 'number') {
          const found = tagsCatalog.find((cat) => cat.id === t)
          return found ? normalizeText(found.label).includes(term) : false
        }
        const label = t.label || t.tag?.label || ''
        return normalizeText(label).includes(term)
      })

      const matchEquipment = (
        recipe.equipment ||
        recipe.recipeEquipments ||
        []
      ).some((e) => {
        if (typeof e === 'number') {
          const found = equipmentCatalog.find((cat) => cat.id === e)
          return found ? normalizeText(found.label).includes(term) : false
        }
        const label = e.label || e.equipment?.label || ''
        return normalizeText(label).includes(term)
      })

      textMatch =
        matchTitle ||
        matchDescription ||
        matchIngredients ||
        matchTags ||
        matchEquipment
    }

    // Extraction sécurisée des IDs des tags et équipements de la recette
    const recipeTagIds: number[] = (recipe.recipeTags || recipe.tags || [])
      .map((t) => (typeof t === 'number' ? t : t.tagId || t.tag?.id || t.id))
      .filter((id): id is number => Boolean(id))

    const recipeEqIds: number[] = (
      recipe.equipment ||
      recipe.recipeEquipments ||
      []
    )
      .map((e) =>
        typeof e === 'number' ? e : e.equipmentId || e.equipment?.id || e.id,
      )
      .filter((id): id is number => Boolean(id))

    const tagMatch =
      selectedTagIds.length === 0 ||
      selectedTagIds.every((id) => recipeTagIds.includes(id))

    const eqMatch =
      selectedEquipmentIds.length === 0 ||
      selectedEquipmentIds.every((id) => recipeEqIds.includes(id))

    return (
      textMatch && tagMatch && eqMatch && matchesDiet(recipe.diet, dietFilter)
    )
  })

  const toggleTag = (id: number) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((tId) => tId !== id) : [...prev, id],
    )
  }

  const toggleEquipment = (id: number) => {
    setSelectedEquipmentIds((prev) =>
      prev.includes(id) ? prev.filter((eId) => eId !== id) : [...prev, id],
    )
  }

  const handleSelectRecipe = (id: string | number) => {
    navigate(`/recipes/${id}`)
  }

  const askDelete = (recipe: RecipeSummaryDTO) => {
    setDeleteError(null)
    setPendingDelete(recipe)
  }

  const cancelDelete = () => {
    if (!deleting) setPendingDelete(null)
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    const { id } = pendingDelete
    setDeleting(true)
    setDeleteError(null)
    try {
      await recipesApi.delete(id)
    } catch (err) {
      if (!(err instanceof ApiError && err.code === 'RECIPE_NOT_FOUND')) {
        setDeleteError(
          err instanceof ApiError && err.code === 'NETWORK_ERROR'
            ? 'Serveur injoignable. Réessaie dans un instant.'
            : 'La suppression a échoué. Réessaie.',
        )
        setDeleting(false)
        return
      }
    }
    setRecipes((current) => current.filter((r) => r.id !== id))
    setPendingDelete(null)
    setDeleting(false)
  }

  if (loading)
    return (
      <p role="status" style={{ padding: 'var(--spacing-md)' }}>
        Chargement des recettes...
      </p>
    )

  if (error)
    return (
      <div role="alert" style={{ padding: 'var(--spacing-md)' }}>
        <p style={{ color: 'red', marginBottom: '12px' }}>Erreur : {error}</p>
        <button
          type="button"
          onClick={handleRetry}
          style={{
            padding: '8px 16px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-surface)',
            color: 'var(--color-text)',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Réessayer
        </button>
      </div>
    )

  return (
    <div style={{ position: 'relative' }}>
      <h2 style={{ fontSize: 'var(--text-xl)' }}>Mes recettes</h2>
      <p
        style={{
          color: 'var(--color-text-muted)',
          fontSize: 'var(--text-sm)',
          margin: '4px 0 20px 0',
        }}
      >
        Bibliothèque, recherche par nom, ingrédients, tags et équipement.
      </p>

      {/* BARRE DE RECHERCHE */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div
          style={{
            flex: '1 1 260px',
            minWidth: 0,
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            background: 'var(--color-surface)',
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
          }}
        >
          <Search
            size={20}
            color="var(--color-text-muted)"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Rechercher une recette ou un ingrédient"
            placeholder="Rechercher une recette ou un ingrédient..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              minWidth: 0,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: 'var(--text-base)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => setSearchQuery('')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
              }}
            >
              Effacer
            </button>
          )}
        </div>
        <select
          aria-label="Régime alimentaire"
          value={dietFilter}
          onChange={(e) => setDietFilter(e.target.value as DietFilter)}
          style={{
            minHeight: '40px',
            padding: '0 12px',
            background: 'var(--color-surface)',
            color: 'var(--color-text)',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            fontFamily: 'inherit',
            fontSize: 'var(--text-sm)',
          }}
        >
          <option value="all">Tous les régimes</option>
          <option value="vegetarian">Végétariennes</option>
          <option value="vegan">Véganes</option>
          <option value="nonVegetarian">Non végétariennes</option>
          <option value="unknown">Régime à vérifier</option>
        </select>
        <button
          type="button"
          aria-label="Options de filtres"
          onClick={() => setIsDrawerOpen(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0 16px',
            minHeight: '40px',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: '8px',
            cursor: 'pointer',
          }}
        >
          <SlidersHorizontal size={20} aria-hidden="true" />
          <span style={{ display: 'none' }} className="mobile-hidden">
            Filtres
          </span>
        </button>
      </div>

      {/* BARRE DES TAGS DYNAMIQUES */}
      <div
        role="group"
        aria-label="Filtrer par tags"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '12px',
        }}
      >
        {tagsCatalog.map((tag) => {
          const active = selectedTagIds.includes(tag.id)
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggleTag(tag.id)}
              style={{
                padding: '6px 16px',
                borderRadius: '999px',
                border: '1px solid',
                borderColor: active
                  ? 'var(--color-accent)'
                  : 'var(--color-border)',
                background: active
                  ? 'var(--color-accent)'
                  : 'var(--color-surface)',
                color: active ? 'white' : 'inherit',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontWeight: active ? 600 : 400,
                transition: 'all 0.2s ease',
              }}
            >
              {tag.label}
            </button>
          )
        })}
      </div>

      {/* BARRE DES ÉQUIPEMENTS DYNAMIQUES */}
      <div
        role="group"
        aria-label="Filtrer par matériel requis"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '20px',
        }}
      >
        {equipmentCatalog.map((eq) => {
          const active = selectedEquipmentIds.includes(eq.id)
          return (
            <button
              key={eq.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggleEquipment(eq.id)}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: '1px solid',
                borderColor: active
                  ? 'var(--color-text)'
                  : 'var(--color-border)',
                background: active
                  ? 'var(--color-text)'
                  : 'var(--color-surface)',
                color: active ? 'var(--color-surface)' : 'inherit',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontSize: 'var(--text-sm)',
                transition: 'all 0.2s ease',
              }}
            >
              {eq.label}
            </button>
          )
        })}
      </div>

      {/* RÉSULTATS */}
      {recipes.length === 0 ? (
        <div style={{ padding: 'var(--spacing-md)' }}>
          <p style={{ marginBottom: '12px' }}>
            Aucune recette enregistrée pour le moment.
          </p>
          <button
            type="button"
            onClick={() => navigate('/recipes/new')}
            style={{
              padding: '10px 16px',
              borderRadius: '8px',
              border: 'none',
              background: 'var(--color-accent)',
              color: 'white',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Créer une recette
          </button>
        </div>
      ) : filteredRecipes.length === 0 ? (
        <div role="status" style={{ padding: 'var(--spacing-md)' }}>
          <p style={{ marginBottom: '12px' }}>
            Aucune recette ne correspond à ces critères.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text)',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 'var(--spacing-md)',
          }}
        >
          {filteredRecipes.map((recipe) => {
            const firstTag = recipe.recipeTags?.[0] || recipe.tags?.[0]
            const categoryLabel =
              typeof firstTag === 'object' && firstTag !== null
                ? firstTag.label || firstTag.tag?.label || 'Recette'
                : 'Recette'

            return (
              <RecipeCard
                key={recipe.id}
                id={recipe.id}
                title={recipe.title}
                description={recipe.description || ''}
                category={categoryLabel}
                imageUrl={photoUrl(recipe.photoId)}
                onClick={handleSelectRecipe}
                onDelete={() => askDelete(recipe)}
              />
            )
          })}
        </div>
      )}

      {/* TIROIR MOBILE POUR OPTIONS SUPPLÉMENTAIRES */}
      {isDrawerOpen && (
        <>
          <div
            onClick={() => setIsDrawerOpen(false)}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.5)',
              zIndex: 40,
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Options de filtres"
            style={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              background: 'var(--color-background)',
              borderTopLeftRadius: '16px',
              borderTopRightRadius: '16px',
              padding: '24px',
              zIndex: 50,
              boxShadow: '0 -4px 6px -1px rgba(0, 0, 0, 0.1)',
              maxHeight: '80vh',
              overflowY: 'auto',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '24px',
              }}
            >
              <h3 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>
                Options de filtres
              </h3>
              <button
                type="button"
                aria-label="Fermer les options de filtres"
                onClick={() => setIsDrawerOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--color-text)',
                }}
              >
                <X size={24} />
              </button>
            </div>
            <p
              style={{
                color: 'var(--color-text-muted)',
                fontSize: 'var(--text-sm)',
              }}
            >
              Tous les tags et équipements sont directement accessibles depuis
              les barres de sélection principales sur l&apos;écran
              d&apos;accueil.
            </p>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                marginTop: '24px',
              }}
            >
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    resetFilters()
                    setIsDrawerOpen(false)
                  }}
                  style={{
                    width: '100%',
                    padding: '12px',
                    background: 'var(--color-surface)',
                    color: 'var(--color-text)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Réinitialiser les filtres
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                style={{
                  width: '100%',
                  padding: '14px',
                  background: 'var(--color-accent)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                Fermer ({filteredRecipes.length} résultats)
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Supprimer cette recette ?"
        message={`« ${pendingDelete?.title ?? ''} » sera supprimée définitivement, avec ses ingrédients et ses étapes.`}
        busy={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
    </div>
  )
}

function App() {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/recipes" replace />} />
          <Route path="/recipes" element={<RecipesPage />} />
          <Route path="/planner" element={<ShoppingListPage />} />
          <Route path="/recipes/new" element={<RecipeCreatePage />} />
          <Route path="/recipes/:id" element={<RecipeDetailPage />} />
          <Route path="*" element={<Navigate to="/recipes" replace />} />
        </Routes>
      </Layout>
    </HashRouter>
  )
}

export default App
