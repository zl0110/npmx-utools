<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import PackageCard from './components/PackageCard.vue'
import { createNpmxPackageUrl, useNpmxSearch } from './composables/useNpmxSearch'
import type { NpmxPackage, UToolsEnterAction } from './types'

const props = defineProps<{
  enterAction: UToolsEnterAction
}>()

const panelRef = useTemplateRef<HTMLElement>('panel')
const resultsRef = useTemplateRef<HTMLElement>('results')
const selectedIndex = shallowRef(0)
const {
  query,
  packages,
  total,
  exhaustiveTotal,
  isLoadingInitial,
  isLoadingMore,
  error,
  hasResults,
  canLoadMore,
  search,
  loadMore
} = useNpmxSearch()
let debounceTimer: ReturnType<typeof window.setTimeout> | undefined
let lastRequestedQuery = ''

const titleText = computed(() => query.value || '搜索 npm 包')
const activePackageCardSelector = '[data-package-active="true"]'

const statusText = computed(() => {
  if (total.value === null) return ''

  const prefix = exhaustiveTotal.value ? '' : '约 '
  const count = new Intl.NumberFormat('zh-CN').format(total.value)

  return `${prefix}${count} 个结果`
})

const messageText = computed(() => {
  if (isLoadingInitial.value) return `正在检索 ${query.value}`
  if (error.value && !hasResults.value) return error.value
  if (!query.value) return '输入 npm 包名检索'
  if (!hasResults.value) return '未找到相关包'
  return ''
})

const selectedPackage = computed(() => packages.value[selectedIndex.value])

const extractQuery = (action: UToolsEnterAction) => {
  if (typeof action.payload === 'string') {
    return action.payload.trim().toLowerCase() === 'npmx' ? '' : action.payload
  }
  if (typeof action.payload === 'number') return String(action.payload)
  return ''
}

const clearPendingSearch = () => {
  if (!debounceTimer) return
  window.clearTimeout(debounceTimer)
  debounceTimer = undefined
}

const clampSelectedIndex = () => {
  if (!packages.value.length) {
    selectedIndex.value = 0
    return
  }

  selectedIndex.value = Math.min(Math.max(selectedIndex.value, 0), packages.value.length - 1)
}

const scrollSelectedPackageIntoView = async () => {
  await nextTick()

  const selectedElement = resultsRef.value?.querySelector<HTMLElement>(activePackageCardSelector)
  selectedElement?.scrollIntoView({
    block: 'nearest',
    inline: 'nearest'
  })
}

const selectPackageIndex = (nextIndex: number, shouldScroll = false) => {
  if (!packages.value.length) {
    selectedIndex.value = 0
    return
  }

  selectedIndex.value = Math.min(Math.max(nextIndex, 0), packages.value.length - 1)

  if (shouldScroll) {
    void scrollSelectedPackageIntoView()
  }
}

const runSearch = async (nextQuery: string, force = false) => {
  const normalizedQuery = nextQuery.trim()

  if (!force && normalizedQuery === lastRequestedQuery) return

  lastRequestedQuery = normalizedQuery
  selectedIndex.value = 0
  await search(normalizedQuery)
  clampSelectedIndex()
  await nextTick()
  if (resultsRef.value) {
    resultsRef.value.scrollTop = 0
  }
}

const scheduleSearch = (nextQuery: string) => {
  clearPendingSearch()

  debounceTimer = window.setTimeout(() => {
    void runSearch(nextQuery)
  }, 250)
}

const setupSubInput = (initialQuery: string) => {
  if (!window.utools) return

  window.utools.setSubInput(({ text }) => {
    scheduleSearch(text)
  }, '搜索 npm 包', true)

  window.utools.setSubInputValue(initialQuery)
  window.utools.subInputFocus()
}

const removeSubInput = () => {
  clearPendingSearch()
  window.utools?.removeSubInput()
}

const openPackage = (item?: NpmxPackage) => {
  if (!item?.name) return

  const url = createNpmxPackageUrl(item.name)
  window.utools?.shellOpenExternal(url)

  if (!window.utools) {
    window.open(url, '_blank', 'noopener,noreferrer')
    return
  }

  window.utools.outPlugin()
}

const handleKeydown = (event: KeyboardEvent) => {
  if (!hasResults.value) return

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (selectedIndex.value >= packages.value.length - 1 && canLoadMore.value) {
      void loadMore()
      return
    }

    selectPackageIndex(selectedIndex.value + 1, true)
    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    selectPackageIndex(selectedIndex.value - 1, true)
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    openPackage(selectedPackage.value)
  }
}

const handleResultsScroll = (event: Event) => {
  const target = event.currentTarget
  if (!(target instanceof HTMLElement)) return

  const distanceToBottom = target.scrollHeight - target.scrollTop - target.clientHeight
  if (distanceToBottom <= 96 && canLoadMore.value) {
    void loadMore()
  }
}

watch(() => props.enterAction, (action) => {
  const initialQuery = extractQuery(action)

  clearPendingSearch()
  setupSubInput(initialQuery)
  void runSearch(initialQuery, true)
}, {
  immediate: true
})

watch(packages, clampSelectedIndex)

onMounted(() => {
  panelRef.value?.focus()
})

onBeforeUnmount(removeSubInput)
</script>

<template>
  <main
    ref="panel"
    class="npmx"
    tabindex="0"
    @keydown="handleKeydown"
  >
    <section class="npmx__header" aria-label="Search status">
      <div class="npmx__title-group">
        <h1 class="npmx__title">{{ titleText }}</h1>
      </div>
      <div v-if="statusText" class="npmx__status">
        {{ statusText }}
      </div>
    </section>

    <section v-if="isLoadingInitial || !hasResults" class="npmx__message">
      {{ messageText }}
    </section>

    <section
      v-else
      ref="results"
      class="npmx__results"
      aria-label="Search results"
      @scroll="handleResultsScroll"
    >
      <PackageCard
        v-for="(item, index) in packages"
        :key="item.name"
        :item="item"
        :active="index === selectedIndex"
        :data-package-active="index === selectedIndex ? 'true' : undefined"
        @select="openPackage(item)"
        @mousemove="selectPackageIndex(index)"
      />
      <div v-if="isLoadingMore" class="npmx__footer">
        正在加载更多
      </div>
      <div v-else-if="error" class="npmx__footer npmx__footer--error">
        {{ error }}
      </div>
    </section>
  </main>
</template>

<style scoped>
.npmx {
  display: flex;
  flex-direction: column;
  height: 560px;
  min-height: 360px;
  padding: 18px;
  outline: none;
  gap: 14px;
}

.npmx__header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  min-height: 58px;
  gap: 16px;
}

.npmx__title-group {
  min-width: 0;
}

.npmx__title {
  overflow: hidden;
  max-width: min(480px, 68vw);
  margin: 0;
  color: var(--app-text);
  font-size: 28px;
  font-weight: 800;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.npmx__status {
  flex: 0 0 auto;
  max-width: 42%;
  overflow-wrap: anywhere;
  color: var(--app-muted);
  font-size: 13px;
  line-height: 1.35;
  text-align: right;
}

.npmx__results {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding-right: 2px;
  flex-direction: column;
  gap: 10px;
}

.npmx__footer {
  flex: 0 0 auto;
  padding: 12px 0 4px;
  color: var(--app-muted);
  font-size: 13px;
  line-height: 1.4;
  text-align: center;
}

.npmx__footer--error {
  color: var(--app-danger);
}

.npmx__message {
  display: grid;
  flex: 1 1 auto;
  min-height: 220px;
  place-items: center;
  border: 1px dashed var(--app-border);
  border-radius: 8px;
  color: var(--app-muted);
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
}

@media (max-width: 480px) {
  .npmx {
    height: 560px;
    padding: 14px;
  }

  .npmx__header {
    align-items: flex-start;
    flex-direction: column;
    gap: 10px;
  }

  .npmx__status {
    max-width: none;
    text-align: left;
  }

  .npmx__title {
    max-width: 100%;
    font-size: 24px;
  }
}
</style>
