<template>
  <main v-if="maintenance?.state === 'active'" class="grid min-h-screen place-items-center bg-base-200 px-4 py-10">
    <section class="w-full max-w-lg rounded-xl border border-base-300 bg-base-100 p-8 shadow-sm" aria-labelledby="maintenance-title">
      <Icon name="lucide:wrench" class="mb-4 h-8 w-8 text-primary" aria-hidden="true" />
      <h1 id="maintenance-title" class="text-2xl font-semibold">System under maintenance</h1>
      <p class="mt-3 whitespace-pre-line break-words text-base-content/75">{{ maintenance.message }}</p>
      <p v-if="endsAt" class="mt-5 text-sm">
        Expected to end <time :datetime="maintenance.ends_at" class="font-semibold">{{ endsAt }}</time>
      </p>
    </section>
  </main>
  <slot v-else />
</template>

<script setup>
const nuxtApp = useNuxtApp()
const { user } = useSanctumAuth()
const config = useRuntimeConfig().public.sanctum
const { tokenStorage } = useAppConfig().sanctum
const maintenance = ref(null)
const endsAt = computed(() => maintenance.value?.ends_at
  ? new Intl.DateTimeFormat('en-ZW', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Harare',
    }).format(new Date(maintenance.value.ends_at)) + ' CAT'
  : '')

let events
let initialSnapshot
let newestStatus = 0
let mounted = false
let removeResponseHook

async function applyStatus(data) {
  if (!mounted || !data) return
  const timestamp = Date.parse(data.server_time)
  if (timestamp < newestStatus) return
  if (Number.isFinite(timestamp)) newestStatus = timestamp

  const wasActive = maintenance.value?.state === 'active'
  if (data.state === 'active') maintenance.value = data

  if ((data.state === 'active' && !wasActive) || data.session_expired) {
    user.value = null
    await tokenStorage.set(nuxtApp, undefined)
    await nuxtApp.callHook('sanctum:logout')
  }

  if (data.state !== 'active' && (wasActive || data.session_expired)) {
    window.location.replace(config.redirect.onAuthOnly || '/login')
    return
  }
  if (timestamp === newestStatus) maintenance.value = data
}

async function loadSnapshot() {
  clearTimeout(initialSnapshot)
  try {
    const bearer = await tokenStorage.get(nuxtApp)
    const { data } = await $fetch('/api/system-maintenance', {
      baseURL: config.baseUrl,
      headers: bearer ? { Authorization: 'Bearer ' + bearer } : undefined,
      timeout: 5000,
      retry: 0,
    })
    await applyStatus(data)
  } catch {
    // Keep a confirmed notice visible until the API or event stream reports recovery.
  }
}

onMounted(() => {
  mounted = true
  removeResponseHook = nuxtApp.hook('sanctum:error:response', ({ response }) => {
    if (response?._data?.code === 'SYSTEM_MAINTENANCE') return applyStatus(response._data.data)
  })
  initialSnapshot = setTimeout(loadSnapshot, 3000)
  events = new EventSource(new URL('/maintenance-events', config.baseUrl))
  events.addEventListener('open', loadSnapshot)
  events.addEventListener('maintenance.changed', event => {
    void applyStatus(JSON.parse(event.data))
  })
})

onBeforeUnmount(() => {
  mounted = false
  clearTimeout(initialSnapshot)
  events?.close()
  removeResponseHook?.()
})
</script>
