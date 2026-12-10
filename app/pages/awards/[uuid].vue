<template>
  <div class="mx-auto w-full max-w-[100rem] space-y-5 p-4 sm:p-6">
    <header class="card card-border bg-base-100 shadow-sm"><div class="card-body gap-4 p-4 sm:p-6"><nav class="breadcrumbs text-sm" aria-label="Breadcrumb"><ul><li><NuxtLink to="/dashboard">Home</NuxtLink></li><li><NuxtLink to="/awards">Awards</NuxtLink></li><li aria-current="page">Award management</li></ul></nav><div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div class="flex min-w-0 items-start gap-3"><div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning"><Icon name="lucide:award" class="h-5 w-5" /></div><div class="min-w-0"><h1 class="text-2xl font-bold">Award management</h1><p v-if="tender" class="mt-1 break-words text-base-content/65">{{ tender.tendernumber }} · {{ tender.title }}</p></div></div><div class="flex flex-wrap gap-2"><NuxtLink v-if="tender && canAccessTenders" :to="`/tenders/${tender.uuid}`" class="btn btn-ghost btn-sm"><Icon name="lucide:file-search" class="h-4 w-4" />View tender</NuxtLink><NuxtLink to="/awards" class="btn btn-outline btn-sm"><Icon name="lucide:arrow-left" class="h-4 w-4" />All awards</NuxtLink></div></div></div></header>
    <div v-if="!canAccessAwards" role="alert" class="alert alert-error"><Icon name="lucide:shield-alert" class="h-5 w-5" /><span>You do not have permission to view awards.</span></div>
    <div v-else-if="loadError" role="alert" class="alert alert-error"><Icon name="lucide:triangle-alert" class="h-5 w-5" /><span>{{ loadError }}</span></div>
    <div v-if="loading" class="card card-border bg-base-100 shadow-sm"><div class="card-body flex-row items-center gap-2 text-base-content/60"><span class="loading loading-spinner loading-sm" /><span>Loading award workspace…</span></div></div>
    <template v-else-if="canAccessAwards && tender">
      <section class="card card-border overflow-hidden bg-base-100 shadow-sm" aria-labelledby="award-details-heading">
        <div class="flex flex-col gap-3 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 id="award-details-heading" class="font-semibold">Award details</h2><p class="text-sm text-base-content/55">Lot-by-lot award recommendation for this tender.</p></div>
          <span class="badge badge-sm" :class="queueStatusClass(tender.award_queue_status)">{{ label(tender.award_queue_status) }}</span>
        </div>
        <div v-if="awardRows.length" class="overflow-x-auto">
          <table class="table">
            <thead><tr><th>Lot</th><th v-if="hasProductAwards">Item</th><th>Awarded to</th><th class="text-right">Award amount</th></tr></thead>
            <tbody>
              <tr v-for="row in awardRows" :key="row.key">
                <td class="font-medium">{{ row.lotName }}</td>
                <td v-if="hasProductAwards">{{ row.itemName }}</td>
                <td>{{ row.supplierName }}</td>
                <td class="text-right font-mono font-semibold">{{ money(row.amount, row.currencyCode) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="p-5"><div role="status" class="alert"><Icon name="lucide:info" class="h-5 w-5" /><span>No lot award has been recorded yet.</span></div></div>
      </section>
      <TendersAwardChallengePanel :tender="tender" @updated="loadTender" />
    </template>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
useHead({ title: 'Award management' })
const route = useRoute()
const { can, guardPage } = useCheckPermission()
const { getTenderAwardWorkspace } = useTenderHelper()
const canAccessAwards = computed(() => can('can.access.awards'))
const canAccessTenders = computed(() => can('can.access.petenders'))
const tender = ref(null)
const loading = ref(true)
const loadError = ref('')
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const queueStatusClass = status => ({ AWAITING_AWARD_RECOMMENDATION: 'badge-ghost', AWAITING_AWARD_GENERATION: 'badge-warning', AWAITING_FINAL_AWARD: 'badge-info', AWARD_GENERATED: 'badge-success' }[status] || 'badge-ghost')
const money = (amount, currency = 'USD') => new Intl.NumberFormat('en-ZW', { style: 'currency', currency: currency || 'USD' }).format(Number(amount || 0))
const hasProductAwards = computed(() => (tender.value?.scoped_awards ?? []).some(award => award.type === 'PRODUCT'))
const awardRows = computed(() => {
  const scopedAwards = tender.value?.scoped_awards ?? []
  if (scopedAwards.length) return scopedAwards.map(award => ({ key: award.key, lotName: award.lot_name || award.name || 'Tender award', itemName: award.type === 'PRODUCT' ? award.name : '—', supplierName: award.supplier?.name || 'Not assigned', amount: award.amount, currencyCode: award.currency_code }))
  if (tender.value?.award) return [{ key: tender.value.award.uuid || 'tender-award', lotName: 'Tender award', itemName: '—', supplierName: tender.value.award.supplier_name || 'Not assigned', amount: tender.value.award.amount, currencyCode: tender.value.award.currency_code }]
  return []
})
async function loadTender() { loading.value = true; loadError.value = ''; try { const { data, error } = await getTenderAwardWorkspace(String(route.params.uuid)); if (error.value) { loadError.value = error.value?.data?.message || 'The award workspace could not be loaded.'; return } tender.value = data.value?.data ?? null; if (!tender.value) loadError.value = 'Tender not found.' } finally { loading.value = false } }
onMounted(async () => { if (!canAccessAwards.value) { await guardPage('can.access.awards', 'You do not have permission to view awards.'); loading.value = false; return } await loadTender() })
</script>
