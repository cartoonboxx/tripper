export type CategoryDomain = 'expenses' | 'places'

export type Categories = Record<CategoryDomain, string[]>

export interface Category {
  id: string
  name: string
  domain: CategoryDomain
}
