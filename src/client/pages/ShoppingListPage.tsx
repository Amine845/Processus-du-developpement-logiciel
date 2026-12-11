// ShoppingListPage.tsx

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { recipesApi } from '../api/recipes.api'
import type {
    RecipeDTO,
    RecipeSummaryDTO,
} from '../../shared/types/recipe.types'

const STORAGE_KEY = 'meal-plan-v1'

const MEALS = [
    { key: 'morning', label: 'Matin' },
    { key: 'noon', label: 'Midi' },
    { key: 'evening', label: 'Soir' },
] as const
type MealKey = (typeof MEALS)[number]['key']

/** Clé : "2026-11-09|noon" -> ids de recettes. */
type Plan = Record<string, number[]>

// --- Dates (en heure locale, sans passer par toISOString) ---
const pad = (n: number) => String(n).padStart(2, '0')
const toDateKey = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (d: Date, n: number) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const startOfWeek = (d: Date) =>
    addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -((d.getDay() + 6) % 7))
const slotKey = (day: string, meal: MealKey) => `${day}|${meal}`

function loadPlan(): Plan {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
        if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
        const plan: Plan = {}
        for (const [key, value] of Object.entries(raw)) {
            if (Array.isArray(value)) {
                plan[key] = value.filter((v): v is number => Number.isInteger(v))
            }
        }
        return plan
    } catch {
        return {}
    }
}

// --- Liste de courses ---
type BaseUnit = 'g' | 'ml' | 'piece'
interface ShoppingLine {
    key: string
    name: string
    unit: BaseUnit
    quantity: number
}

function normalize(quantity: number, unit: string): { quantity: number; unit: BaseUnit } {
    if (unit === 'kg') return { quantity: quantity * 1000, unit: 'g' }
    if (unit === 'l') return { quantity: quantity * 1000, unit: 'ml' }
    if (unit === 'ml' || unit === 'g') return { quantity, unit }
    return { quantity, unit: 'piece' }
}

const round2 = (n: number) => Math.round(n * 100) / 100

function formatQuantity({ quantity, unit }: ShoppingLine): string {
    if (unit === 'g') {
        return quantity >= 1000 ? `${round2(quantity / 1000)} kg` : `${round2(quantity)} g`
    }
    if (unit === 'ml') {
        return quantity >= 1000 ? `${round2(quantity / 1000)} l` : `${round2(quantity)} ml`
    }
    return `${round2(quantity)} unité(s)`
}

function buildShoppingList(
    counts: Map<number, number>,
    details: Record<number, RecipeDTO | null>,
): ShoppingLine[] {
    const lines = new Map<string, ShoppingLine>()
    for (const [recipeId, times] of counts) {
        const recipe = details[recipeId]
        if (!recipe) continue
        for (const ing of recipe.ingredients) {
            const { quantity, unit } = normalize(ing.quantity * times, ing.unit)
            const key = `${ing.canonicalName.trim().toLowerCase()}|${unit}`
            const existing = lines.get(key)
            if (existing) existing.quantity += quantity
            else lines.set(key, { key, name: ing.canonicalName.trim(), unit, quantity })
        }
    }
    return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export const ShoppingListPage = () => {
    const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
    const [plan, setPlan] = useState<Plan>(loadPlan)
    const [recipes, setRecipes] = useState<RecipeSummaryDTO[] | null>(null)
    const [loadError, setLoadError] = useState(false)
    const [picker, setPicker] = useState<{ day: string; meal: MealKey } | null>(null)
    const [search, setSearch] = useState('')
    const [details, setDetails] = useState<Record<number, RecipeDTO | null>>({})
    const [checked, setChecked] = useState<Set<string>>(new Set())
    const requested = useRef<Set<number>>(new Set())

    const days = useMemo(
        () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
        [weekStart],
    )
    const todayKey = toDateKey(new Date())

    // Liste des recettes (pour le sélecteur et les titres)
    useEffect(() => {
        recipesApi
            .getAll()
            .then(setRecipes)
            .catch(() => setLoadError(true))
    }, [])

    // Sauvegarde du planning
    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
        } catch {
            /* stockage indisponible : le planning reste en mémoire */
        }
    }, [plan])

    // Les cases cochées sont propres à la semaine affichée
    useEffect(() => {
        setChecked(new Set())
    }, [weekStart])

    const recipesById = useMemo(
        () => new Map((recipes ?? []).map((r) => [r.id, r])),
        [recipes],
    )

    // Combien de fois chaque recette apparaît cette semaine
    const weekCounts = useMemo(() => {
        const counts = new Map<number, number>()
        for (const d of days) {
            for (const m of MEALS) {
                for (const id of plan[slotKey(toDateKey(d), m.key)] ?? []) {
                    if (recipesById.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1)
                }
            }
        }
        return counts
    }, [days, plan, recipesById])

    // Charge le détail (ingrédients) des recettes planifiées
    useEffect(() => {
        for (const id of weekCounts.keys()) {
            if (requested.current.has(id)) continue
            requested.current.add(id)
            recipesApi
                .getById(id)
                .then((recipe) => setDetails((prev) => ({ ...prev, [id]: recipe })))
                .catch(() => {
                    requested.current.delete(id) // permet de réessayer plus tard
                })
        }
    }, [weekCounts])

    const shoppingList = useMemo(
        () => buildShoppingList(weekCounts, details),
        [weekCounts, details],
    )
    const pending = [...weekCounts.keys()].some((id) => !(id in details))

    // --- Actions ---
    const addRecipe = (recipeId: number) => {
        if (!picker) return
        const key = slotKey(picker.day, picker.meal)
        setPlan((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), recipeId] }))
        setPicker(null)
        setSearch('')
    }

    const removeRecipe = (key: string, index: number) => {
        setPlan((prev) => {
            const next = (prev[key] ?? []).filter((_, i) => i !== index)
            const copy = { ...prev }
            if (next.length === 0) delete copy[key]
            else copy[key] = next
            return copy
        })
    }

    const toggleChecked = (key: string) => {
        setChecked((prev) => {
            const next = new Set(prev)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
        })
    }

    const filteredRecipes = (recipes ?? []).filter((r) =>
        r.title.toLowerCase().includes(search.trim().toLowerCase()),
    )

    const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
        d.toLocaleDateString('fr-FR', opts)
    const weekLabel = `${fmt(days[0], { day: 'numeric', month: 'short' })} – ${fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`

    const navButton: React.CSSProperties = {
        display: 'flex',
        alignItems: 'center',
        padding: '6px 10px',
        background: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 8,
        cursor: 'pointer',
    }

    return (
        <div>
            <h2 style={{ fontSize: 'var(--text-xl)' }}>Planificateur & courses</h2>

            {/* Navigation de semaine */}
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    margin: '12px 0 16px',
                    flexWrap: 'wrap',
                }}
            >
                <button
                    type="button"
                    style={navButton}
                    aria-label="Semaine précédente"
                    onClick={() => setWeekStart((w) => addDays(w, -7))}
                >
                    <ChevronLeft size={18} />
                </button>
                <strong style={{ minWidth: 180, textAlign: 'center' }}>{weekLabel}</strong>
                <button
                    type="button"
                    style={navButton}
                    aria-label="Semaine suivante"
                    onClick={() => setWeekStart((w) => addDays(w, 7))}
                >
                    <ChevronRight size={18} />
                </button>
                <button
                    type="button"
                    style={navButton}
                    onClick={() => setWeekStart(startOfWeek(new Date()))}
                >
                    Aujourd'hui
                </button>
            </div>

            {loadError && (
                <p style={{ color: 'red' }}>
                    Impossible de charger les recettes. Vérifie que le serveur est lancé.
                </p>
            )}

            {/* Calendrier */}
            <div style={{ overflowX: 'auto' }}>
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: '64px repeat(7, minmax(110px, 1fr))',
                        gap: 6,
                        minWidth: 840,
                    }}
                >
                    <div />
                    {days.map((d) => {
                        const isToday = toDateKey(d) === todayKey
                        return (
                            <div
                                key={toDateKey(d)}
                                style={{
                                    textAlign: 'center',
                                    padding: '6px 0',
                                    borderRadius: 8,
                                    fontWeight: 600,
                                    fontSize: 'var(--text-sm)',
                                    background: isToday ? 'var(--color-accent)' : 'transparent',
                                    color: isToday ? 'white' : 'inherit',
                                }}
                            >
                                {fmt(d, { weekday: 'short' })} {d.getDate()}
                            </div>
                        )
                    })}

                    {MEALS.map((meal) => (
                        <MealRow
                            key={meal.key}
                            label={meal.label}
                            days={days}
                            mealKey={meal.key}
                            plan={plan}
                            recipesById={recipesById}
                            onOpen={(day) => setPicker({ day, meal: meal.key })}
                            onRemove={removeRecipe}
                        />
                    ))}
                </div>
            </div>

            {/* Liste de courses */}
            <section style={{ marginTop: 32 }}>
                <h3 style={{ fontSize: 'var(--text-lg, 1.125rem)', marginBottom: 8 }}>
                    Liste de courses
                </h3>

                {weekCounts.size === 0 ? (
                    <p style={{ color: 'var(--color-text-muted)' }}>
                        Ajoute des recettes au planning pour générer la liste de la semaine.
                    </p>
                ) : (
                    <>
                        {pending && (
                            <p style={{ color: 'var(--color-text-muted)' }}>
                                Chargement des ingrédients...
                            </p>
                        )}
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                            {shoppingList.map((line) => {
                                const done = checked.has(line.key)
                                return (
                                    <li key={line.key}>
                                        <label
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                                padding: '6px 0',
                                                borderBottom: '1px solid var(--color-border)',
                                                cursor: 'pointer',
                                                textDecoration: done ? 'line-through' : 'none',
                                                opacity: done ? 0.5 : 1,
                                            }}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={done}
                                                onChange={() => toggleChecked(line.key)}
                                            />
                                            <span style={{ flex: 1 }}>{line.name}</span>
                                            <span style={{ fontWeight: 600 }}>{formatQuantity(line)}</span>
                                        </label>
                                    </li>
                                )
                            })}
                        </ul>
                    </>
                )}
            </section>

            {/* Sélecteur de recette */}
            {picker && (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setPicker(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0,0,0,0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: 'var(--color-bg, white)',
                            color: 'inherit',
                            borderRadius: 12,
                            padding: 16,
                            width: 'min(420px, 92vw)',
                            maxHeight: '80vh',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 12,
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>
                                {MEALS.find((m) => m.key === picker.meal)?.label} –{' '}
                                {fmt(new Date(`${picker.day}T00:00:00`), {
                                    weekday: 'long',
                                    day: 'numeric',
                                    month: 'long',
                                })}
                            </strong>
                            <button
                                type="button"
                                aria-label="Fermer"
                                onClick={() => setPicker(null)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <input
                            autoFocus
                            type="search"
                            placeholder="Rechercher une recette"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{ padding: 8 }}
                        />

                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, overflowY: 'auto' }}>
                            {filteredRecipes.map((r) => (
                                <li key={r.id}>
                                    <button
                                        type="button"
                                        onClick={() => addRecipe(r.id)}
                                        style={{
                                            width: '100%',
                                            textAlign: 'left',
                                            padding: '10px 8px',
                                            background: 'none',
                                            border: 'none',
                                            borderBottom: '1px solid var(--color-border)',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {r.title}
                                    </button>
                                </li>
                            ))}
                            {filteredRecipes.length === 0 && (
                                <li style={{ padding: 8, color: 'var(--color-text-muted)' }}>
                                    Aucune recette trouvée.
                                </li>
                            )}
                        </ul>
                    </div>
                </div>
            )}
        </div>
    )
}

// --- Une ligne du calendrier (Matin / Midi / Soir) ---
interface MealRowProps {
    label: string
    mealKey: MealKey
    days: Date[]
    plan: Plan
    recipesById: Map<number, RecipeSummaryDTO>
    onOpen: (day: string) => void
    onRemove: (slot: string, index: number) => void
}

function MealRow({ label, mealKey, days, plan, recipesById, onOpen, onRemove }: MealRowProps) {
    return (
        <>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 600,
                }}
            >
                {label}
            </div>
            {days.map((d) => {
                const day = toDateKey(d)
                const key = slotKey(day, mealKey)
                const ids = (plan[key] ?? []).filter((id) => recipesById.has(id))
                return (
                    <div
                        key={key}
                        onClick={() => onOpen(day)}
                        style={{
                            minHeight: 84,
                            padding: 6,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            background: 'var(--color-surface)',
                            border: '1px solid var(--color-border)',
                            borderRadius: 8,
                            cursor: 'pointer',
                        }}
                    >
                        {ids.map((id, index) => (
                            <div
                                key={`${id}-${index}`}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    fontSize: 'var(--text-xs)',
                                    background: 'var(--color-accent)',
                                    color: 'white',
                                    borderRadius: 4,
                                    padding: '2px 4px',
                                }}
                            >
                                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {recipesById.get(id)?.title}
                                </span>
                                <button
                                    type="button"
                                    aria-label={`Retirer ${recipesById.get(id)?.title ?? 'la recette'}`}
                                    onClick={(e) => {
                                        e.stopPropagation()
                                        onRemove(key, index)
                                    }}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        color: 'inherit',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        padding: 0,
                                    }}
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        ))}
                        <div
                            style={{
                                marginTop: 'auto',
                                alignSelf: 'center',
                                color: 'var(--color-text-muted)',
                                display: 'flex',
                            }}
                            aria-hidden="true"
                        >
                            <Plus size={16} />
                        </div>
                    </div>
                )
            })}
        </>
    )
}