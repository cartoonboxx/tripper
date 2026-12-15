export type CategoryDomain = 'expenses' | 'places'

export type Categories = Record<CategoryDomain, string[]>

export interface Category {
  ownerId?: string | null
  id: string
  name: string
  domain: CategoryDomain
}
