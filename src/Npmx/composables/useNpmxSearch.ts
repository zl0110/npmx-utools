import { computed, readonly, shallowRef } from 'vue'
import type { NpmxPackage, NpmxSearchOptions, NpmxSearchResponse } from '../types'

interface ServicesApi {
  searchNpmxPackages?: (query: string, options?: NpmxSearchOptions) => Promise<NpmxSearchResponse>
}

declare global {
  interface Window {
    services?: ServicesApi
  }
}

const PAGE_LENGTH = 25

const toErrorMessage = (error: unknown) => {
  if (error instanceof Error && error.message) return error.message
  return '检索失败，请稍后再试'
}

const mergeUniquePackages = (currentItems: NpmxPackage[], nextItems: NpmxPackage[]) => {
  const seenNames = new Set(currentItems.map((item) => item.name))
  const mergedItems = [...currentItems]

  for (const item of nextItems) {
    if (!item.name || seenNames.has(item.name)) continue
    seenNames.add(item.name)
    mergedItems.push(item)
  }

  return mergedItems
}

export const createNpmxPackageUrl = (packageName: string) => {
  const safePath = packageName
    .split('/')
    .map((segment) => encodeURIComponent(segment).replace(/^%40/, '@'))
    .join('/')

  return `https://npmx.dev/package/${safePath}`
}

export function useNpmxSearch () {
  const query = shallowRef('')
  const packages = shallowRef<NpmxPackage[]>([])
  const total = shallowRef<number | null>(null)
  const exhaustiveTotal = shallowRef(false)
  const hasMore = shallowRef(false)
  const isLoadingInitial = shallowRef(false)
  const isLoadingMore = shallowRef(false)
  const error = shallowRef('')
  let requestId = 0

  const hasResults = computed(() => packages.value.length > 0)
  const canLoadMore = computed(() => hasMore.value && !isLoadingInitial.value && !isLoadingMore.value)

  const resetMeta = () => {
    total.value = null
    exhaustiveTotal.value = false
    hasMore.value = false
  }

  const applyResponseMeta = (response: NpmxSearchResponse) => {
    total.value = typeof response.total === 'number' ? response.total : null
    exhaustiveTotal.value = response.exhaustiveTotal
    hasMore.value = response.hasMore
  }

  const search = async (nextQuery: string) => {
    const normalizedQuery = nextQuery.trim()
    const currentRequestId = ++requestId

    query.value = normalizedQuery
    error.value = ''
    packages.value = []
    resetMeta()

    if (!normalizedQuery) {
      isLoadingInitial.value = false
      isLoadingMore.value = false
      return
    }

    if (!window.services?.searchNpmxPackages) {
      error.value = '请在 uTools 插件环境中运行'
      return
    }

    isLoadingInitial.value = true
    isLoadingMore.value = false

    try {
      const response = await window.services.searchNpmxPackages(normalizedQuery, {
        offset: 0,
        length: PAGE_LENGTH
      })

      if (currentRequestId !== requestId) return

      packages.value = mergeUniquePackages([], response.items)
      applyResponseMeta(response)
    } catch (err) {
      if (currentRequestId !== requestId) return
      error.value = toErrorMessage(err)
      resetMeta()
    } finally {
      if (currentRequestId === requestId) {
        isLoadingInitial.value = false
      }
    }
  }

  const loadMore = async () => {
    if (!query.value || !canLoadMore.value || !window.services?.searchNpmxPackages) return

    const currentRequestId = requestId
    const currentQuery = query.value

    error.value = ''
    isLoadingMore.value = true

    try {
      const response = await window.services.searchNpmxPackages(currentQuery, {
        offset: packages.value.length,
        length: PAGE_LENGTH
      })

      if (currentRequestId !== requestId) return

      packages.value = mergeUniquePackages(packages.value, response.items)
      applyResponseMeta(response)
    } catch (err) {
      if (currentRequestId !== requestId) return
      error.value = toErrorMessage(err)
    } finally {
      if (currentRequestId === requestId) {
        isLoadingMore.value = false
      }
    }
  }

  return {
    query: readonly(query),
    packages: readonly(packages),
    total: readonly(total),
    exhaustiveTotal: readonly(exhaustiveTotal),
    isLoadingInitial: readonly(isLoadingInitial),
    isLoadingMore: readonly(isLoadingMore),
    error: readonly(error),
    hasResults,
    canLoadMore,
    search,
    loadMore
  }
}
