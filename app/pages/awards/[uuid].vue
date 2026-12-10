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
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 id="award-details-heading" class="font-semibold">{{ isProductBasedAward ? 'Product / service awards' : 'Lot awards' }}</h2>
              <span class="badge badge-outline badge-sm">{{ isProductBasedAward ? 'Award by product / service' : 'Award by lot' }}</span>
            </div>
            <p class="mt-1 text-sm text-base-content/55">{{ isProductBasedAward ? 'Each selected product or service is awarded separately.' : 'All products and services in each lot are awarded to one bidder.' }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="badge badge-sm" :class="queueStatusClass(tender.award_queue_status)">{{ label(tender.award_queue_status) }}</span>
            <button v-if="canPublishAward" type="button" class="btn btn-warning btn-sm" :disabled="awardActionSaving" @click="createOfficialNotice"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:file-badge" class="h-4 w-4" />Create official award notice</button>
            <button v-if="canConfirmFinalAward" type="button" class="btn btn-success btn-sm" :disabled="awardActionSaving || !challengeState.loaded || challengeState.hasOpenChallenge" @click="confirmFinalAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:badge-check" class="h-4 w-4" />Confirm final award</button>
            <button v-if="canReverseCurrentAward" type="button" class="btn btn-error btn-outline btn-sm" @click="reverseDialog?.showModal()"><Icon name="lucide:undo-2" class="h-4 w-4" />Reverse award</button>
          </div>
        </div>

        <div v-if="isProductBasedAward && productAwards.length" class="overflow-x-auto">
          <table class="table table-sm">
            <thead><tr><th>Product / service</th><th>Lot</th><th class="text-right">Quantity</th><th class="text-right">Unit price</th><th>Awarded to</th><th class="text-right">Award value</th></tr></thead>
            <tbody>
              <tr v-for="award in productAwards" :key="award.key">
                <td class="font-medium">{{ award.name }}</td>
                <td class="text-base-content/65">{{ award.lotName }}</td>
                <td class="text-right tabular-nums">{{ quantity(award.quantity) }}</td>
                <td class="text-right tabular-nums">{{ award.unitPrice == null ? '—' : money(award.unitPrice, award.currencyCode) }}</td>
                <td>{{ award.supplierName }}</td>
                <td class="text-right font-semibold tabular-nums">{{ money(award.amount, award.currencyCode) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="!isProductBasedAward && lotAwards.length" class="divide-y divide-base-200">
          <section v-for="award in lotAwards" :key="award.key" :aria-labelledby="`${award.key}-heading`">
            <div class="grid gap-3 bg-base-200/45 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.55fr)_auto] sm:items-center">
              <div><p class="text-xs text-base-content/50">Lot</p><h3 :id="`${award.key}-heading`" class="font-semibold">{{ award.lotName }}</h3></div>
              <div><p class="text-xs text-base-content/50">Awarded to</p><p class="font-medium">{{ award.supplierName }}</p></div>
              <div class="sm:text-right"><p class="text-xs text-base-content/50">Lot award value</p><p class="font-semibold tabular-nums">{{ money(award.amount, award.currencyCode) }}</p></div>
            </div>
            <div v-if="award.items.length" class="overflow-x-auto">
              <table class="table table-sm">
                <thead><tr><th>Product / service</th><th class="text-right">Quantity</th><th class="text-right">Unit price</th><th class="text-right">Line value</th></tr></thead>
                <tbody>
                  <tr v-for="item in award.items" :key="item.key">
                    <td class="font-medium">{{ item.name }}</td>
                    <td class="text-right tabular-nums">{{ quantity(item.quantity) }}</td>
                    <td class="text-right tabular-nums">{{ item.unitPrice == null ? '—' : money(item.unitPrice, item.currencyCode) }}</td>
                    <td class="text-right font-semibold tabular-nums">{{ money(item.amount, item.currencyCode) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="px-5 py-4 text-sm text-base-content/55">No product or service price breakdown was submitted for this lot.</div>
          </section>
        </div>
        <div v-else class="p-5"><div role="status" class="alert"><Icon name="lucide:info" class="h-5 w-5" /><span>No award recommendation has been recorded yet.</span></div></div>
      </section>

      <TendersAwardChallengePanel :key="`${tender.uuid}:${tender.award?.status || 'none'}`" :tender="tender" hide-award-summary @challenge-state="setChallengeState" @updated="loadTender" />
    </template>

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
const { getTenderAwardWorkspace, publishTenderAward, finalizeTenderAward, reverseTenderAward } = useTenderHelper()
const canAccessAwards = computed(() => can('can.access.awards'))
const canAccessTenders = computed(() => can('can.access.petenders'))
const canApproveAward = computed(() => can('can.approve.award'))
const canFinalizeAward = computed(() => can('can.finalize.award'))
const canReverseAward = computed(() => can('can.reverse.award'))
const tender = ref(null)
const loading = ref(true)
const reversing = ref(false)
const awardActionSaving = ref(false)
const loadError = ref('')
const actionMessage = ref('')
const actionSucceeded = ref(false)
const reversalReason = ref('')
const reverseDialog = ref(null)
const challengeState = ref({ loaded: false, hasOpenChallenge: false })
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const queueStatusClass = status => ({ AWAITING_AWARD_RECOMMENDATION: 'badge-ghost', AWAITING_AWARD_GENERATION: 'badge-warning', AWAITING_FINAL_AWARD: 'badge-info', AWARD_GENERATED: 'badge-success' }[status] || 'badge-ghost')
const money = (amount, currency = 'USD') => new Intl.NumberFormat('en-ZW', { style: 'currency', currency: currency || 'USD' }).format(Number(amount || 0))
const quantity = value => value == null ? '—' : new Intl.NumberFormat('en-ZW', { maximumFractionDigits: 2 }).format(Number(value))
const scopedAwards = computed(() => tender.value?.scoped_awards ?? [])
const isProductBasedAward = computed(() => String(tender.value?.response_rules || '').toUpperCase() === 'SELECTED')
const canPublishAward = computed(() => tender.value?.award?.status === 'DRAFT' && canApproveAward.value)
const canConfirmFinalAward = computed(() => ['PUBLISHED', 'STANDSTILL'].includes(tender.value?.award?.status) && canFinalizeAward.value)
const canReverseCurrentAward = computed(() => canReverseAward.value && tender.value?.award?.status === 'PUBLISHED' && tender.value?.status === 'STANDSTILL')
const productAwards = computed(() => scopedAwards.value.filter(award => award.type === 'PRODUCT').map(award => ({
  key: award.key,
  name: award.name || 'Unnamed product / service',
  lotName: award.lot_name || 'Unspecified lot',
  supplierName: award.supplier?.name || 'Not assigned',
  quantity: award.quantity,
  unitPrice: award.unit_price,
  amount: award.amount,
  currencyCode: award.currency_code || 'USD',
})))
const lotAwards = computed(() => {
  const lots = scopedAwards.value.filter(award => award.type !== 'PRODUCT').map(award => ({
    key: award.key,
    lotName: award.lot_name || award.name || 'Tender award',
    supplierName: award.supplier?.name || 'Not assigned',
    amount: award.amount,
    currencyCode: award.currency_code || 'USD',
    items: (award.items || []).map(item => ({
      key: item.key,
      name: item.name || 'Unnamed product / service',
      quantity: item.quantity,
      unitPrice: item.unit_price,
      amount: item.amount,
      currencyCode: award.currency_code || 'USD',
    })),
  }))
  if (lots.length) return lots
  if (tender.value?.award && !isProductBasedAward.value) return [{ key: tender.value.award.uuid || 'tender-award', lotName: 'Tender award', supplierName: tender.value.award.supplier_name || 'Not assigned', amount: tender.value.award.amount, currencyCode: tender.value.award.currency_code || 'USD', items: [] }]
  return []
})

async function loadTender() {
  loading.value = true
  loadError.value = ''
  challengeState.value = { loaded: false, hasOpenChallenge: false }
  try {
    const { data, error } = await getTenderAwardWorkspace(String(route.params.uuid))
    if (error.value) { loadError.value = error.value?.data?.message || 'The award workspace could not be loaded.'; return }
    tender.value = data.value?.data ?? null
    if (!tender.value) loadError.value = 'Tender not found.'
  } finally { loading.value = false }
}

function setChallengeState(state) {
  challengeState.value = state
}

async function performAwardAction(permission, operation, successMessage) {
  if (!guardAction(permission, 'You do not have permission to perform this award action.')) return
  awardActionSaving.value = true
  actionMessage.value = ''
  try {
    const { data, status, error } = await operation()
    actionSucceeded.value = status.value
    actionMessage.value = status.value ? data.value?.message || successMessage : error.value?.data?.message || 'The award action failed.'
    if (status.value) await loadTender()
  } finally { awardActionSaving.value = false }
}

async function createOfficialNotice() {
  await performAwardAction('can.approve.award', () => publishTenderAward(tender.value.uuid), 'Official award notice created and standstill started.')
}

async function confirmFinalAward() {
  await performAwardAction('can.finalize.award', () => finalizeTenderAward(tender.value.uuid), 'Final award confirmed.')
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
