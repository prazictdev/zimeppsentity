<template>
  <div class="w-full space-y-6 p-4 sm:p-6">
    <header class="card card-border bg-base-100 shadow-sm">
      <div class="card-body gap-3 p-5">
        <nav class="breadcrumbs text-sm" aria-label="Breadcrumb">
          <ul><li><NuxtLink to="/dashboard">Home</NuxtLink></li><li aria-current="page">Awards</li></ul>
        </nav>
        <div class="flex items-start gap-3">
          <div class="rounded-lg bg-success/10 p-2 text-success"><Icon name="lucide:award" class="h-5 w-5" /></div>
          <div><h1 class="text-xl font-bold">Awards</h1><p class="text-sm text-base-content/60">Tenders awaiting award completion and confirmed awards.</p></div>
        </div>
      </div>
    </header>

    <div v-if="!canAccess" role="alert" class="alert alert-error"><Icon name="lucide:shield-alert" class="h-5 w-5" /><span>You do not have permission to view awards.</span></div>
    <template v-else>
      <div class="card card-border bg-base-100 shadow-sm">
        <div class="card-body grid gap-3 p-4 sm:grid-cols-[180px_minmax(0,1fr)]">
          <label class="fieldset"><span class="fieldset-legend">Year</span><select v-model.number="year" class="select select-bordered"><option v-for="option in yearOptions" :key="option" :value="option">{{ option }}</option></select></label>
          <label class="fieldset"><span class="fieldset-legend">Search</span><input v-model.trim="search" type="search" class="input input-bordered w-full" placeholder="Tender number or title"></label>
        </div>
      </div>

      <div v-if="errorMessage" role="alert" class="alert alert-error"><Icon name="lucide:triangle-alert" class="h-5 w-5" /><span>{{ errorMessage }}</span></div>
      <div v-if="loading" class="card card-border bg-base-100 shadow-sm"><div class="card-body flex-row items-center justify-center gap-2 p-12"><span class="loading loading-spinner" /><span>Loading awards…</span></div></div>
      <div v-else-if="!tenders.length" class="card card-dash bg-base-100"><div class="card-body items-center p-12 text-center text-base-content/45"><Icon name="lucide:inbox" class="h-9 w-9" /><p>No award-stage tenders found.</p></div></div>
      <section v-else class="card card-border overflow-hidden bg-base-100 shadow-sm" aria-labelledby="award-register-heading">
        <div class="flex items-center justify-between border-b border-base-200 px-5 py-4">
          <div><h2 id="award-register-heading" class="font-semibold">Award register</h2><p class="text-xs text-base-content/55">{{ pagination.total || 0 }} tender{{ pagination.total === 1 ? '' : 's' }}</p></div>
        </div>
        <div class="overflow-x-auto">
          <table class="table">
            <thead><tr><th>Tender number</th><th>Title</th><th>Recommended on</th><th>Waiting time</th><th>Status</th><th class="text-right">Action</th></tr></thead>
            <tbody>
              <tr v-for="tender in tenders" :key="tender.uuid" class="hover:bg-base-200/40">
                <td class="font-mono text-sm">{{ tender.tendernumber || '—' }}</td>
                <td class="min-w-72 font-medium">{{ tender.title }}</td>
                <td class="whitespace-nowrap text-sm">{{ formatRecommendedAt(tender.award?.recommended_at) }}</td>
                <td class="whitespace-nowrap text-sm font-medium" :class="waitingTimeClass(tender.award?.recommended_at)">{{ waitingTime(tender.award?.recommended_at) }}</td>
                <td><span class="badge badge-sm whitespace-nowrap" :class="queueStatusClass(tender.award_queue_status)">{{ label(tender.award_queue_status) }}</span></td>
                <td class="text-right"><NuxtLink :to="`/awards/${tender.uuid}`" class="btn btn-primary btn-sm"><Icon name="lucide:eye" class="h-4 w-4" />View</NuxtLink></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div class="flex items-center justify-between rounded-box border border-base-200 bg-base-100 p-3"><button class="btn btn-sm" :disabled="loading || page <= 1" @click="page--">Previous</button><span class="text-xs text-base-content/55">Page {{ pagination.current_page || 1 }} of {{ pagination.last_page || 1 }}</span><button class="btn btn-sm" :disabled="loading || page >= (pagination.last_page || 1)" @click="page++">Next</button></div>
    </template>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
useHead({ title: 'Awards' })
const { can } = useCheckPermission()
const { getAwardTenders } = useTenderHelper()
const canAccess = computed(() => can('can.access.awards'))
const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 5 }, (_, index) => currentYear - 2 + index)
const year = ref(currentYear)
const search = ref('')
const page = ref(1)
const loading = ref(false)
const errorMessage = ref('')
const pagination = reactive({ data: [], current_page: 1, last_page: 1, total: 0 })
const tenders = computed(() => pagination.data ?? [])
const now = ref(Date.now())
let searchTimer
let clockTimer
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const queueStatusClass = status => ({ AWAITING_AWARD_RECOMMENDATION: 'badge-ghost', AWAITING_AWARD_GENERATION: 'badge-warning', AWAITING_FINAL_AWARD: 'badge-info', AWARD_GENERATED: 'badge-success' }[status] || 'badge-ghost')
const formatRecommendedAt = value => value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not recommended'
function waitingTime(value) {
  if (!value) return 'Not started'
  const minutes = Math.max(0, Math.floor((now.value - new Date(value).getTime()) / 60000))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'}`
}
function waitingTimeClass(value) {
  if (!value) return 'text-base-content/45'
  const days = (now.value - new Date(value).getTime()) / 86400000
  return days >= 7 ? 'text-error' : days >= 3 ? 'text-warning' : 'text-base-content/70'
}
async function load() { loading.value = true; errorMessage.value = ''; const { data, error } = await getAwardTenders({ page: page.value, perPage: 20, year: year.value, search: search.value }); if (error.value) errorMessage.value = error.value?.data?.message || 'Failed to load awards.'; else Object.assign(pagination, data.value?.data ?? {}); loading.value = false }
watch(year, () => { page.value = 1; load() })
watch(page, load)
watch(search, () => { page.value = 1; clearTimeout(searchTimer); searchTimer = setTimeout(load, 400) })
onMounted(() => { if (canAccess.value) load(); clockTimer = setInterval(() => { now.value = Date.now() }, 60000) })
onBeforeUnmount(() => { clearTimeout(searchTimer); clearInterval(clockTimer) })
</script>
