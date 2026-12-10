<template>
  <div class="mx-auto w-full max-w-[100rem] space-y-5 p-4 sm:p-6">
    <header class="card card-border bg-base-100 shadow-sm">
      <div class="card-body gap-4 p-4 sm:p-6">
        <nav class="breadcrumbs text-sm" aria-label="Breadcrumb"><ul><li><NuxtLink to="/dashboard">Home</NuxtLink></li><li><NuxtLink to="/awards">Awards</NuxtLink></li><li aria-current="page">Award details</li></ul></nav>
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="flex min-w-0 items-start gap-3"><div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning"><Icon name="lucide:award" class="h-5 w-5" /></div><div class="min-w-0"><h1 class="text-2xl font-bold">Award details</h1><p v-if="tender" class="mt-1 break-words text-base-content/65">{{ tender.tendernumber }} · {{ tender.title }}</p></div></div>
          <div class="flex flex-wrap gap-2"><NuxtLink v-if="tender && canAccessTenders" :to="`/tenders/${tender.uuid}`" class="btn btn-ghost btn-sm"><Icon name="lucide:file-search" class="h-4 w-4" />View tender</NuxtLink><NuxtLink to="/awards" class="btn btn-outline btn-sm"><Icon name="lucide:arrow-left" class="h-4 w-4" />All awards</NuxtLink></div>
        </div>
      </div>
    </header>

    <div v-if="!canAccessAwards" role="alert" class="alert alert-error"><Icon name="lucide:shield-alert" class="h-5 w-5" /><span>You do not have permission to view awards.</span></div>
    <div v-else-if="loadError" role="alert" class="alert alert-error"><Icon name="lucide:triangle-alert" class="h-5 w-5" /><span>{{ loadError }}</span></div>
    <div v-if="actionMessage" role="alert" class="alert" :class="actionSucceeded ? 'alert-success' : 'alert-error'"><Icon :name="actionSucceeded ? 'lucide:check-circle-2' : 'lucide:triangle-alert'" class="h-5 w-5" /><span>{{ actionMessage }}</span></div>
    <div v-if="loading" class="card card-border bg-base-100 shadow-sm"><div class="card-body flex-row items-center gap-2 text-base-content/60"><span class="loading loading-spinner loading-sm" /><span>Loading award workspace…</span></div></div>

    <template v-else-if="canAccessAwards && tender">
      <section class="card card-border overflow-hidden bg-base-100 shadow-sm" aria-labelledby="award-details-heading">
        <div class="flex flex-col gap-3 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 id="award-details-heading" class="font-semibold">{{ hasProductAwards ? 'Awards by product' : 'Awards by lot' }}</h2><p class="text-sm text-base-content/55">{{ hasProductAwards ? 'Winning products are grouped under each awarded bidder.' : 'Each lot and its awarded bidder.' }}</p></div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="badge badge-sm" :class="queueStatusClass(tender.award_queue_status)">{{ label(tender.award_queue_status) }}</span>
            <button v-if="hasProductAwards" type="button" class="btn btn-outline btn-sm" @click="productsDialog?.showModal()"><Icon name="lucide:package-search" class="h-4 w-4" />View awarded products</button>
            <button v-if="canReverseCurrentAward" type="button" class="btn btn-error btn-outline btn-sm" @click="reverseDialog?.showModal()"><Icon name="lucide:undo-2" class="h-4 w-4" />Reverse award</button>
          </div>
        </div>

        <div v-if="hasProductAwards" class="overflow-x-auto">
          <table class="table">
            <thead><tr><th>Awarded bidder</th><th>Products awarded</th><th class="text-right">Total award value</th></tr></thead>
            <tbody><tr v-for="group in productAwardGroups" :key="group.key"><td class="font-medium">{{ group.supplierName }}</td><td>{{ group.products.length }}</td><td class="text-right font-mono font-semibold">{{ money(group.total, group.currencyCode) }}</td></tr></tbody>
          </table>
        </div>
        <div v-else-if="lotAwards.length" class="overflow-x-auto">
          <table class="table">
            <thead><tr><th>Lot</th><th>Awarded to</th><th class="text-right">Award amount</th></tr></thead>
            <tbody><tr v-for="award in lotAwards" :key="award.key"><td class="font-medium">{{ award.lotName }}</td><td>{{ award.supplierName }}</td><td class="text-right font-mono font-semibold">{{ money(award.amount, award.currencyCode) }}</td></tr></tbody>
          </table>
        </div>
        <div v-else class="p-5"><div role="status" class="alert"><Icon name="lucide:info" class="h-5 w-5" /><span>No award recommendation has been recorded yet.</span></div></div>
      </section>

      <TendersAwardChallengePanel :tender="tender" hide-award-summary @updated="loadTender" />
    </template>

    <dialog ref="productsDialog" class="modal">
      <div class="modal-box max-w-5xl p-0">
        <header class="flex items-center justify-between border-b border-base-200 px-5 py-4"><div><h2 class="text-lg font-semibold">Awarded products</h2><p class="text-sm text-base-content/55">Products grouped by winning bidder.</p></div><form method="dialog"><button class="btn btn-circle btn-ghost btn-sm" aria-label="Close awarded products"><Icon name="lucide:x" class="h-4 w-4" /></button></form></header>
        <div class="max-h-[70vh] space-y-4 overflow-y-auto p-5">
          <section v-for="group in productAwardGroups" :key="group.key" class="overflow-hidden rounded-box border border-base-200">
            <div class="flex flex-col gap-1 bg-base-200/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><h3 class="font-semibold">{{ group.supplierName }}</h3><span class="font-mono text-sm font-semibold">{{ money(group.total, group.currencyCode) }}</span></div>
            <div class="overflow-x-auto"><table class="table table-sm"><thead><tr><th>Lot</th><th>Product</th><th class="text-right">Quantity</th><th class="text-right">Unit price</th><th class="text-right">Award amount</th></tr></thead><tbody><tr v-for="product in group.products" :key="product.key"><td>{{ product.lotName }}</td><td class="font-medium">{{ product.name }}</td><td class="text-right font-mono">{{ product.quantity ?? '—' }}</td><td class="text-right font-mono">{{ product.unitPrice == null ? '—' : money(product.unitPrice, product.currencyCode) }}</td><td class="text-right font-mono font-semibold">{{ money(product.amount, product.currencyCode) }}</td></tr></tbody></table></div>
          </section>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>

    <dialog ref="reverseDialog" class="modal">
      <div class="modal-box">
        <h2 class="text-lg font-semibold">Reverse published award?</h2>
        <p class="mt-2 text-sm text-base-content/65">This returns the award to a draft recommendation and moves the tender back to the evaluated stage. Finalized awards cannot be reversed here.</p>
        <form class="mt-4 space-y-4" @submit.prevent="reverseAward">
          <label class="fieldset"><span class="fieldset-legend">Reason for reversal</span><textarea v-model.trim="reversalReason" class="textarea textarea-bordered min-h-28 w-full" minlength="10" maxlength="2000" required placeholder="Record why the published award is being reversed." /></label>
          <div class="modal-action"><button type="button" class="btn" :disabled="reversing" @click="reverseDialog?.close()">Cancel</button><button type="submit" class="btn btn-error" :disabled="reversing || reversalReason.length < 10"><span v-if="reversing" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:undo-2" class="h-4 w-4" />Reverse award</button></div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
useHead({ title: 'Award details' })
const route = useRoute()
const { can, guardPage, guardAction } = useCheckPermission()
const { getTenderAwardWorkspace, reverseTenderAward } = useTenderHelper()
const canAccessAwards = computed(() => can('can.access.awards'))
const canAccessTenders = computed(() => can('can.access.petenders'))
const canReverseAward = computed(() => can('can.reverse.award'))
const tender = ref(null)
const loading = ref(true)
const reversing = ref(false)
const loadError = ref('')
const actionMessage = ref('')
const actionSucceeded = ref(false)
const reversalReason = ref('')
const productsDialog = ref(null)
const reverseDialog = ref(null)
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const queueStatusClass = status => ({ AWAITING_AWARD_RECOMMENDATION: 'badge-ghost', AWAITING_AWARD_GENERATION: 'badge-warning', AWAITING_FINAL_AWARD: 'badge-info', AWARD_GENERATED: 'badge-success' }[status] || 'badge-ghost')
const money = (amount, currency = 'USD') => new Intl.NumberFormat('en-ZW', { style: 'currency', currency: currency || 'USD' }).format(Number(amount || 0))
const scopedAwards = computed(() => tender.value?.scoped_awards ?? [])
const hasProductAwards = computed(() => scopedAwards.value.some(award => award.type === 'PRODUCT'))
const canReverseCurrentAward = computed(() => canReverseAward.value && tender.value?.award?.status === 'PUBLISHED' && tender.value?.status === 'STANDSTILL')
const productAwardGroups = computed(() => {
  const groups = new Map()
  scopedAwards.value.filter(award => award.type === 'PRODUCT').forEach((award) => {
    const key = String(award.supplier?.id ?? award.supplier?.uuid ?? award.supplier?.name ?? 'unassigned')
    if (!groups.has(key)) groups.set(key, { key, supplierName: award.supplier?.name || 'Not assigned', currencyCode: award.currency_code || 'USD', total: 0, products: [] })
    const group = groups.get(key)
    group.total += Number(award.amount || 0)
    group.products.push({ key: award.key, name: award.name || 'Unnamed product', lotName: award.lot_name || 'Unspecified lot', quantity: award.quantity, unitPrice: award.unit_price, amount: award.amount, currencyCode: award.currency_code || 'USD' })
  })
  return [...groups.values()]
})
const lotAwards = computed(() => {
  const lots = scopedAwards.value.filter(award => award.type !== 'PRODUCT').map(award => ({ key: award.key, lotName: award.lot_name || award.name || 'Tender award', supplierName: award.supplier?.name || 'Not assigned', amount: award.amount, currencyCode: award.currency_code || 'USD' }))
  if (lots.length) return lots
  if (tender.value?.award && !hasProductAwards.value) return [{ key: tender.value.award.uuid || 'tender-award', lotName: 'Tender award', supplierName: tender.value.award.supplier_name || 'Not assigned', amount: tender.value.award.amount, currencyCode: tender.value.award.currency_code || 'USD' }]
  return []
})

async function loadTender() {
  loading.value = true
  loadError.value = ''
  try {
    const { data, error } = await getTenderAwardWorkspace(String(route.params.uuid))
    if (error.value) { loadError.value = error.value?.data?.message || 'The award workspace could not be loaded.'; return }
    tender.value = data.value?.data ?? null
    if (!tender.value) loadError.value = 'Tender not found.'
  } finally { loading.value = false }
}

async function reverseAward() {
  if (!guardAction('can.reverse.award', 'You do not have permission to reverse awards.')) return
  reversing.value = true
  actionMessage.value = ''
  try {
    const { data, status, error } = await reverseTenderAward(tender.value.uuid, reversalReason.value)
    actionSucceeded.value = status.value
    actionMessage.value = status.value ? data.value?.message || 'Award reversed to draft recommendation.' : error.value?.data?.message || 'The award could not be reversed.'
    if (status.value) {
      reverseDialog.value?.close()
      reversalReason.value = ''
      await loadTender()
    }
  } finally { reversing.value = false }
}

onMounted(async () => {
  if (!canAccessAwards.value) { await guardPage('can.access.awards', 'You do not have permission to view awards.'); loading.value = false; return }
  await loadTender()
})
</script>
