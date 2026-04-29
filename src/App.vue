<script lang="ts" setup>
import { onMounted, shallowRef } from 'vue'
import NpmxSearch from './Npmx/index.vue'

const route = shallowRef('')
const enterAction = shallowRef({})

onMounted(() => {
  if (!window.utools) {
    route.value = 'npmx'
    enterAction.value = {
      code: 'npmx',
      type: 'over',
      payload: ''
    }
    return
  }

  window.utools.onPluginEnter((action) => {
    route.value = action.code
    enterAction.value = action
    window.utools.setExpendHeight(560)
  })

  window.utools.onPluginOut(() => {
    route.value = ''
    enterAction.value = {}
  })
})
</script>

<template>
  <NpmxSearch v-if="route === 'npmx'" :enter-action="enterAction" />
</template>
