import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { recipesApi } from '../api/recipes.api'
import type { RecipeSummaryDTO } from '../../shared/types/recipe.types'

export default function RecipeListPage() {
  const [recipes, setRecipes] = useState<RecipeSummaryDTO[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    recipesApi.getAll().then(
      (rows) => {
        if (active) setRecipes(rows)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [])
  return (
    <section>
      <h2>Mes recettes</h2>
      <Link to="/recipes/new">Créer une recette</Link>
      {failed ? (
        <p role="alert">Impossible de charger les recettes.</p>
      ) : recipes === null ? (
        <p role="status">Chargement…</p>
      ) : recipes.length === 0 ? (
        <p>Aucune recette enregistrée.</p>
      ) : (
        <ul>
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <Link to={`/recipes/${recipe.id}`}>{recipe.title}</Link>
              {recipe.diet && (
                <span
                  style={{
                    display: 'inline-flex',
                    gap: 6,
                    marginLeft: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  {recipe.diet.vegetarian === 'yes' && (
                    <small
                      aria-label="Végétarien"
                      style={{ color: 'var(--color-success, #16803c)' }}
                    >
                      Végétarien
                    </small>
                  )}
                  {recipe.diet.vegan === 'yes' && (
                    <small
                      aria-label="Végan"
                      style={{ color: 'var(--color-success, #16803c)' }}
                    >
                      Végan
                    </small>
                  )}
                  {(recipe.diet.vegetarian === 'unknown' ||
                    recipe.diet.vegan === 'unknown') && (
                    <small
                      title="Classification CIQUAL insuffisante"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      À vérifier
                    </small>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
