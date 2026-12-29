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

let timer
let checking = false
let mounted = false
let removeResponseHook

async function checkMaintenance() {
  if (checking) return
  checking = true
  clearTimeout(timer)
  let nextCheck = 15_000

  try {
    const bearer = await tokenStorage.get(nuxtApp)
    const { data } = await $fetch('/api/system-maintenance', {
      baseURL: config.baseUrl,
      headers: bearer ? { Authorization: 'Bearer ' + bearer } : undefined,
      timeout: 5000,
      retry: 0,
    })
    if (!mounted) return

    const wasActive = maintenance.value?.state === 'active'
    if (data.state === 'active') maintenance.value = data

    if ((data.state === 'active' || data.session_expired) && (user.value || bearer)) {
      user.value = null
      await tokenStorage.set(nuxtApp, undefined)
      await nuxtApp.callHook('sanctum:logout')
    }

    if (data.state !== 'active' && (wasActive || data.session_expired)) {
      window.location.replace(config.redirect.onAuthOnly || '/login')
      return
    }
    maintenance.value = data

    const boundary = data.state === 'scheduled' ? data.starts_at : data.state === 'active' ? data.ends_at : null
    if (boundary) {
      nextCheck = Math.max(250, Math.min(nextCheck, Date.parse(boundary) - Date.parse(data.server_time)))
    }
  } catch {
    // Keep showing a confirmed maintenance notice while the API is unreachable.
  } finally {
    checking = false
    if (mounted) {
      timer = setTimeout(checkMaintenance, nextCheck)
    }
  }
}

onMounted(() => {
  mounted = true
  removeResponseHook = nuxtApp.hook('sanctum:error:response', ({ response }) => {
    if (response?._data?.code === 'SYSTEM_MAINTENANCE') void checkMaintenance()
  })
  void checkMaintenance()
  window.addEventListener('focus', checkMaintenance)
  window.addEventListener('online', checkMaintenance)
})

onBeforeUnmount(() => {
  mounted = false
  clearTimeout(timer)
  removeResponseHook?.()
  window.removeEventListener('focus', checkMaintenance)
  window.removeEventListener('online', checkMaintenance)
})
</script>
