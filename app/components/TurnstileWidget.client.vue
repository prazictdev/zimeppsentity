<template>
  <div ref="container" class="min-h-[65px] w-full" />
</template>

<script setup>
const props = defineProps({
  siteKey: { type: String, required: true },
  resetKey: { type: Number, default: 0 },
})

const emit = defineEmits(['verified', 'expired', 'error'])
const container = ref(null)
let widgetId = null

const loadTurnstile = () => new Promise((resolve, reject) => {
  if (window.turnstile) {
    resolve(window.turnstile)
    return
  }

  const existingScript = document.querySelector('script[data-turnstile-script]')
  if (existingScript) {
    existingScript.addEventListener('load', () => resolve(window.turnstile), { once: true })
    existingScript.addEventListener('error', reject, { once: true })
    return
  }

  const script = document.createElement('script')
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  script.async = true
  script.defer = true
  script.dataset.turnstileScript = 'true'
  script.addEventListener('load', () => resolve(window.turnstile), { once: true })
  script.addEventListener('error', reject, { once: true })
  document.head.appendChild(script)
})

const renderWidget = async () => {
  try {
    const turnstile = await loadTurnstile()
    if (!container.value || !turnstile) {
      emit('error')
      return
    }

    widgetId = turnstile.render(container.value, {
      sitekey: props.siteKey,
      action: 'login',
      appearance: 'always',
      size: 'flexible',
      theme: 'auto',
      callback: (token) => emit('verified', token),
      'expired-callback': () => emit('expired'),
      'error-callback': () => emit('error'),
    })
  } catch {
    emit('error')
  }
}

watch(() => props.resetKey, () => {
  if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId)
})

onMounted(renderWidget)
onBeforeUnmount(() => {
  if (widgetId !== null && window.turnstile) window.turnstile.remove(widgetId)
})
</script>
