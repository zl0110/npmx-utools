export interface NpmxPackage {
  name: string
  version: string
  description?: string
  downloadsLast30Days: number
  deprecated?: boolean
  isDeprecated?: boolean
}

export interface NpmxSearchOptions {
  offset?: number
  length?: number
}

export interface NpmxSearchResponse {
  items: NpmxPackage[]
  total: number | null
  exhaustiveTotal: boolean
  offset: number
  length: number
  hasMore: boolean
}

export interface UToolsEnterAction {
  code?: string
  type?: string
  payload?: unknown
}
