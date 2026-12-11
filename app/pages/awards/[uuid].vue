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
            <button v-if="canSubmitAward" type="button" class="btn btn-primary btn-sm" :disabled="awardActionSaving" @click="awardDialog?.showModal()"><Icon name="lucide:files" class="h-4 w-4" />Create award</button>
            <button v-if="canReviewCurrentAward" type="button" class="btn btn-info btn-sm" :disabled="awardActionSaving" @click="reviewCurrentAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:scan-search" class="h-4 w-4" />Review award</button>
            <button v-if="canApproveCurrentAward" type="button" class="btn btn-warning btn-sm" :disabled="awardActionSaving" @click="approveCurrentAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:badge-check" class="h-4 w-4" />Approve award</button>
            <button v-if="canConfirmFinalAward" type="button" class="btn btn-success btn-sm" :disabled="awardActionSaving || !challengeState.loaded || challengeState.hasOpenChallenge" @click="confirmFinalAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:badge-check" class="h-4 w-4" />Confirm final award</button>
            <button v-if="canReverseCurrentAward" type="button" class="btn btn-error btn-outline btn-sm" @click="reverseDialog?.showModal()"><Icon name="lucide:undo-2" class="h-4 w-4" />Reverse award</button>
          </div>
        </div>

        <div v-if="scopedAwards.length" class="divide-y divide-base-200">
          <section v-for="scope in scopedAwards" :key="scope.key" :aria-labelledby="`${scope.key}-heading`">
            <div class="flex flex-col gap-2 bg-base-200/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p class="text-xs text-base-content/50">{{ scope.type === 'PRODUCT' ? scope.lot_name || 'Product / service' : 'Lot' }}</p><h3 :id="`${scope.key}-heading`" class="font-semibold">{{ scope.name }}</h3></div>
              <span class="badge badge-outline badge-sm">{{ scope.type === 'PRODUCT' ? 'Award per product' : 'Award per lot' }}</span>
            </div>
            <div class="overflow-x-auto">
              <table class="table table-sm">
                <thead><tr><th>Rank</th><th>Bidder</th><th v-if="scope.type === 'PRODUCT'" class="text-right">Quantity</th><th v-if="scope.type === 'PRODUCT'" class="text-right">Unit price</th><th class="text-right">Quoted amount</th><th>Outcome</th></tr></thead>
                <tbody>
                  <tr v-for="offer in scope.offers" :key="`${scope.key}:${offer.bid_uuid}`" :class="offer.recommended ? 'bg-success/10' : ''">
                    <td class="tabular-nums">{{ offer.rank }}</td>
                    <td class="font-medium">{{ offer.bidder?.name || 'Unknown bidder' }}</td>
                    <td v-if="scope.type === 'PRODUCT'" class="text-right tabular-nums">{{ quantity(offer.quantity) }}</td>
                    <td v-if="scope.type === 'PRODUCT'" class="text-right tabular-nums">{{ offer.unit_price == null ? '—' : money(offer.unit_price, tender.award?.currency_code || 'USD') }}</td>
                    <td class="text-right font-semibold tabular-nums">{{ money(offer.amount, tender.award?.currency_code || 'USD') }}</td>
                    <td><span v-if="offer.recommended" class="badge badge-success badge-sm"><Icon name="lucide:award" class="h-3.5 w-3.5" />Awarded</span><span v-else class="text-base-content/45">Not awarded</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="scope.type !== 'PRODUCT'" class="border-t border-base-200 px-5 py-4">
              <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-base-content/45">Products / services quoted by awarded bidder</p>
              <div class="overflow-x-auto"><table class="table table-xs"><thead><tr><th>Product / service</th><th class="text-right">Quantity</th><th class="text-right">Unit price</th><th class="text-right">Line value</th></tr></thead><tbody><tr v-for="item in scope.items" :key="item.key"><td>{{ item.name }}</td><td class="text-right">{{ quantity(item.quantity) }}</td><td class="text-right">{{ money(item.unit_price, tender.award?.currency_code || 'USD') }}</td><td class="text-right font-medium">{{ money(item.amount, tender.award?.currency_code || 'USD') }}</td></tr></tbody></table></div>
            </div>
          </section>
        </div>
        <div v-else class="p-5"><div role="status" class="alert"><Icon name="lucide:info" class="h-5 w-5" /><span>No award recommendation has been recorded yet.</span></div></div>
      </section>

      <section v-if="awardWorkflow.status && awardWorkflow.status !== 'DRAFT'" class="card card-border bg-base-100 shadow-sm" aria-labelledby="award-control-heading">
        <div class="card-body gap-5 p-5">
          <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 id="award-control-heading" class="font-semibold">Award control</h2><p class="text-sm text-base-content/55">Document, review, approval and standstill record.</p></div><span class="badge" :class="queueStatusClass(tender.award_queue_status)">{{ label(tender.award_queue_status) }}</span></div>
          <ul class="steps steps-vertical lg:steps-horizontal">
            <li class="step step-primary">Documents submitted</li>
            <li class="step" :class="awardWorkflow.reviewed_at || !awardWorkflow.review_required ? 'step-primary' : ''">Review</li>
            <li class="step" :class="awardWorkflow.approved_at ? 'step-primary' : ''">Approval</li>
            <li class="step" :class="awardWorkflow.standstill_ends_at ? 'step-primary' : ''">Standstill</li>
            <li class="step" :class="tender.award?.status === 'FINALIZED' ? 'step-primary' : ''">Accepted & finalized</li>
          </ul>
          <div class="grid gap-4 lg:grid-cols-2">
            <div class="overflow-x-auto rounded-box border border-base-200"><table class="table table-sm"><thead><tr><th>Letter</th><th>Bidder</th><th>File</th></tr></thead><tbody><tr v-for="document in awardWorkflow.documents" :key="document.uuid"><td><span class="badge badge-outline badge-sm">{{ document.type === 'AWARD_LETTER' ? 'Award' : 'Rejection' }}</span></td><td>{{ document.supplier?.name }}</td><td><a v-if="document.url" :href="document.url" target="_blank" rel="noopener" class="link link-primary">{{ document.filename }}</a><span v-else>{{ document.filename }}</span></td></tr></tbody></table></div>
            <dl class="grid grid-cols-2 gap-3 rounded-box border border-base-200 p-4 text-sm"><div><dt class="text-base-content/50">Contract fee total</dt><dd class="mt-1 font-semibold">{{ money(awardWorkflow.contract_fee_amount, tender.award?.currency_code || 'USD') }}</dd></div><div><dt class="text-base-content/50">Legal source</dt><dd class="mt-1">SI 9 of 2026</dd></div><div><dt class="text-base-content/50">Reviewed</dt><dd class="mt-1">{{ formatDate(awardWorkflow.reviewed_at) }}</dd></div><div><dt class="text-base-content/50">Approved</dt><dd class="mt-1">{{ formatDate(awardWorkflow.approved_at) }}</dd></div></dl>
          </div>
        </div>
      </section>

      <TendersAwardChallengePanel :key="`${tender.uuid}:${tender.award?.status || 'none'}`" :tender="tender" hide-award-summary @challenge-state="setChallengeState" @updated="loadTender" />
    </template>

    <dialog ref="awardDialog" class="modal">
      <div class="modal-box max-w-3xl">
        <h2 class="text-lg font-semibold">Create award</h2>
        <p class="mt-1 text-sm text-base-content/60">Attach one letter for every bidder. Winning bidders receive award letters; unsuccessful bidders receive rejection letters.</p>
        <form class="mt-5 space-y-4" @submit.prevent="submitAwardDocuments">
          <div class="overflow-x-auto rounded-box border border-base-200"><table class="table table-sm"><thead><tr><th>Bidder</th><th>Outcome</th><th>Required document</th></tr></thead><tbody><tr v-for="bidder in bidders" :key="bidder.id"><td class="font-medium">{{ bidder.name }}</td><td><span class="badge badge-sm" :class="bidder.awarded ? 'badge-success' : 'badge-ghost'">{{ bidder.awarded ? 'Awarded' : 'Not awarded' }}</span></td><td><input type="file" accept=".pdf,.doc,.docx" class="file-input file-input-sm w-full" required @change="setAwardFile(bidder.id, $event)" /><p class="mt-1 text-xs text-base-content/45">{{ bidder.awarded ? 'Award letter' : 'Rejection letter' }}</p></td></tr></tbody></table></div>
          <label class="fieldset"><span class="fieldset-legend">Submission note (optional)</span><textarea v-model.trim="awardComments" class="textarea min-h-20 w-full" maxlength="5000" /></label>
          <div v-if="documentError" role="alert" class="alert alert-error"><Icon name="lucide:triangle-alert" class="h-5 w-5" /><span>{{ documentError }}</span></div>
          <div class="modal-action"><button type="button" class="btn" :disabled="awardActionSaving" @click="awardDialog?.close()">Cancel</button><button type="submit" class="btn btn-primary" :disabled="awardActionSaving || bidders.some(bidder => !awardFiles[bidder.id])"><span v-if="awardActionSaving" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:send" class="h-4 w-4" />Submit award</button></div>
        </form>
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
const { getTenderAwardWorkspace, submitTenderAward, reviewTenderAward, publishTenderAward, finalizeTenderAward, reverseTenderAward } = useTenderHelper()
const { presignAndUpload } = useS3Upload()
const canAccessAwards = computed(() => can('can.access.awards'))
const canAccessTenders = computed(() => can('can.access.petenders'))
const canCreateAward = computed(() => can('can.create.award'))
const canReviewAward = computed(() => can('can.review.award'))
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
const awardDialog = ref(null)
const awardFiles = reactive({})
const awardComments = ref('')
const documentError = ref('')
const challengeState = ref({ loaded: false, hasOpenChallenge: false })
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const queueStatusClass = status => ({ AWAITING_AWARD_RECOMMENDATION: 'badge-ghost', AWAITING_AWARD_GENERATION: 'badge-warning', AWAITING_AWARD_REVIEW: 'badge-info', AWAITING_AWARD_APPROVAL: 'badge-warning', AWAITING_FINAL_AWARD: 'badge-info', AWARD_GENERATED: 'badge-success' }[status] || 'badge-ghost')
const money = (amount, currency = 'USD') => new Intl.NumberFormat('en-ZW', { style: 'currency', currency: currency || 'USD' }).format(Number(amount || 0))
const quantity = value => value == null ? '—' : new Intl.NumberFormat('en-ZW', { maximumFractionDigits: 2 }).format(Number(value))
const formatDate = value => value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const scopedAwards = computed(() => tender.value?.scoped_awards ?? [])
const awardWorkflow = computed(() => tender.value?.award_workflow ?? {})
const isProductBasedAward = computed(() => String(tender.value?.response_rules || '').toUpperCase() === 'SELECTED')
const canSubmitAward = computed(() => tender.value?.award?.status === 'DRAFT' && canCreateAward.value)
const canReviewCurrentAward = computed(() => tender.value?.award?.status === 'PENDING_REVIEW' && canReviewAward.value)
const canApproveCurrentAward = computed(() => tender.value?.award?.status === 'PENDING_APPROVAL' && canApproveAward.value)
const canConfirmFinalAward = computed(() => ['PUBLISHED', 'STANDSTILL'].includes(tender.value?.award?.status) && canFinalizeAward.value)
const canReverseCurrentAward = computed(() => canReverseAward.value && tender.value?.award?.status === 'PUBLISHED' && tender.value?.status === 'STANDSTILL')
const bidders = computed(() => {
  if (tender.value?.award_bidders?.length) return tender.value.award_bidders
  const rows = new Map()
  scopedAwards.value.forEach((scope) => {
    ;(scope.offers || []).forEach((offer) => {
      const id = Number(offer.bidder?.id)
      if (!id) return
      const current = rows.get(id) || { id, name: offer.bidder?.name || 'Unknown bidder', awarded: false }
      current.awarded ||= Boolean(offer.recommended)
      rows.set(id, current)
    })
  })
  return [...rows.values()].sort((a, b) => Number(b.awarded) - Number(a.awarded) || a.name.localeCompare(b.name))
})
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
  await performAwardAction('can.approve.award', () => publishTenderAward(tender.value.uuid), 'Award approved and standstill started.')
}

function setAwardFile(companyId, event) {
  const [file] = event.target.files || []
  if (file) awardFiles[companyId] = file
  else delete awardFiles[companyId]
}

async function submitAwardDocuments() {
  if (!guardAction('can.create.award', 'You do not have permission to create awards.')) return
  awardActionSaving.value = true
  documentError.value = ''
  try {
    const documents = []
    for (const bidder of bidders.value) {
      const file = awardFiles[bidder.id]
      const upload = await presignAndUpload(file, 'tender-awards')
      if (!upload.ok) throw new Error(upload.error)
      documents.push({ supplier_company_id: bidder.id, type: bidder.awarded ? 'AWARD_LETTER' : 'REJECTION_LETTER', disk: 's3', path: upload.key, filename: file.name, mime_type: file.type || null, size: file.size })
    }
    const { data, status, error } = await submitTenderAward(tender.value.uuid, { documents, comments: awardComments.value || null })
    if (!status.value) throw error.value
    actionSucceeded.value = true
    actionMessage.value = data.value?.message || 'Award submitted.'
    awardDialog.value?.close()
    Object.keys(awardFiles).forEach(key => delete awardFiles[key])
    awardComments.value = ''
    await loadTender()
  } catch (exception) {
    documentError.value = exception?.data?.message || exception?.response?._data?.message || exception?.message || 'Award documents could not be submitted.'
  } finally { awardActionSaving.value = false }
}

async function reviewCurrentAward() {
  await performAwardAction('can.review.award', () => reviewTenderAward(tender.value.uuid), 'Award reviewed and forwarded for approval.')
}

async function approveCurrentAward() {
  await performAwardAction('can.approve.award', () => publishTenderAward(tender.value.uuid), 'Award approved and standstill started.')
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
