<template>
  <Teleport to="body">
    <div v-if="blocked" class="fixed inset-0 z-[1000] grid place-items-center bg-base-200 p-6" role="presentation">
      <div role="alert" class="alert alert-warning alert-vertical w-full max-w-lg shadow-2xl sm:alert-horizontal">
        <Icon name="lucide:monitor-x" class="h-8 w-8 shrink-0" />
        <div class="min-w-0 flex-1">
          <h1 class="text-lg font-semibold">This portal is already open</h1>
          <p class="mt-1 text-sm">Continue in the existing tab. If it was closed unexpectedly, wait a few seconds and check again.</p>
        </div>
        <button type="button" class="btn btn-warning btn-sm" @click="checkAgain">
          <Icon name="lucide:refresh-cw" class="h-4 w-4" />
          Check again
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
const blocked = useState('single-tab-blocked', () => false)
const { $singleTab } = useNuxtApp()
const checkAgain = () => $singleTab.checkAgain()
</script>
