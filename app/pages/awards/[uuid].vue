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
              <h2 id="award-details-heading" class="font-semibold">{{ isProductBasedAward ? 'Award packages by bidder' : 'Lot awards' }}</h2>
              <span class="badge badge-outline badge-sm">{{ isProductBasedAward ? 'Grouped by bidder' : 'Award by lot' }}</span>
            </div>
            <p class="mt-1 text-sm text-base-content/55">{{ isProductBasedAward ? 'Each winning bidder receives one award covering every product or service awarded to them.' : 'All products and services in each lot are awarded to one bidder.' }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="badge badge-sm" :class="queueStatusClass(tender.award_queue_status)">{{ label(tender.award_queue_status) }}</span>
            <button v-if="canSubmitAward && !isProductBasedAward" type="button" class="btn btn-primary btn-sm" :disabled="awardActionSaving" @click="awardDialog?.showModal()"><Icon name="lucide:files" class="h-4 w-4" />Create award</button>
            <button v-if="canReviewCurrentAward" type="button" class="btn btn-info btn-sm" :disabled="awardActionSaving" @click="reviewCurrentAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:scan-search" class="h-4 w-4" />Review award</button>
            <button v-if="canApproveCurrentAward" type="button" class="btn btn-warning btn-sm" :disabled="awardActionSaving" @click="approveCurrentAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:badge-check" class="h-4 w-4" />Approve award</button>
            <button v-if="canReverseCurrentAward" type="button" class="btn btn-error btn-outline btn-sm" @click="reverseDialog?.showModal()"><Icon name="lucide:undo-2" class="h-4 w-4" />Reverse award</button>
          </div>
        </div>

        <div v-if="isProductBasedAward && bidderAwardPackages.length" class="grid grid-cols-1 gap-4 border-b border-base-200 p-5">
          <article v-for="awardPackage in bidderAwardPackages" :key="awardPackage.supplier.id" class="card card-border bg-base-100">
            <div class="card-body gap-4 p-4">
              <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div><p class="text-xs font-medium uppercase tracking-wide text-base-content/45">Recommended bidder</p><h3 class="card-title mt-1 text-base">{{ awardPackage.supplier.name }}</h3><p class="mt-1 text-sm text-base-content/55">One award letter · {{ awardPackage.product_count }} {{ awardPackage.product_count === 1 ? 'product' : 'products' }}<span v-if="awardPackage.lot_count"> across {{ awardPackage.lot_count }} {{ awardPackage.lot_count === 1 ? 'lot' : 'lots' }}</span></p></div>
                <div class="flex items-end gap-3 sm:flex-col sm:items-end">
                  <div class="text-left sm:text-right"><p class="text-xs text-base-content/45">Award value</p><p class="mt-1 font-semibold tabular-nums">{{ money(awardPackage.amount, awardPackage.currency_code) }}</p></div>
                  <button v-if="canSubmitAward" type="button" class="btn btn-primary btn-sm" :disabled="awardActionSaving" @click="awardDialog?.showModal()"><Icon name="lucide:files" class="h-4 w-4" />Create award</button>
                </div>
              </div>
              <div class="overflow-x-auto rounded-box border border-base-200">
                <table class="table table-sm">
                  <thead><tr><th>Lot</th><th>Product / service</th><th class="text-right">Quantity</th><th class="text-right">Unit price</th><th class="text-right">Line value</th></tr></thead>
                  <tbody><tr v-for="product in awardPackage.products" :key="`${awardPackage.supplier.id}:${product.scope_key}:${product.key}`"><td class="text-base-content/60">{{ product.lot_name || '—' }}</td><td class="font-medium">{{ product.name }}</td><td class="text-right tabular-nums">{{ quantity(product.quantity) }}</td><td class="text-right tabular-nums">{{ money(product.unit_price, awardPackage.currency_code) }}</td><td class="text-right font-medium tabular-nums">{{ money(product.amount, awardPackage.currency_code) }}</td></tr></tbody>
                </table>
              </div>
            </div>
          </article>
        </div>

        <div v-if="scopedAwards.length" class="divide-y divide-base-200">
          <div v-if="isProductBasedAward" class="px-5 py-4"><h3 class="font-semibold">Product evaluation breakdown</h3><p class="mt-1 text-sm text-base-content/55">Quoted prices and the recommendation for each product or service.</p></div>
          <section v-for="scope in scopedAwards" :key="scope.key" :aria-labelledby="`${scope.key}-heading`">
            <div class="flex flex-col gap-2 bg-base-200/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p class="text-xs text-base-content/50">{{ scope.type === 'PRODUCT' ? scope.lot_name || 'Product / service' : 'Lot' }}</p><h3 :id="`${scope.key}-heading`" class="font-semibold">{{ scope.name }}</h3></div>
              <span class="badge badge-outline badge-sm">{{ scope.type === 'PRODUCT' ? 'Award per product' : 'Award per lot' }}</span>
            </div>
            <div class="overflow-x-auto">
              <table class="table table-sm">
                <thead><tr><th>Rank</th><th>Bidder</th><th class="text-right">Total quoted</th><th>Recommendation</th></tr></thead>
                <tbody v-for="offer in scope.offers" :key="`${scope.key}:${offer.bid_uuid}`" class="border-b border-base-200 last:border-b-0">
                  <tr :class="offer.recommended ? 'bg-success/10' : ''">
                    <td class="tabular-nums">{{ offer.rank }}</td>
                    <td class="font-semibold">{{ offer.bidder?.name || 'Unknown bidder' }}</td>
                    <td class="text-right font-semibold tabular-nums">{{ money(offer.amount, tender.award?.currency_code || 'USD') }}</td>
                    <td>
                      <span v-if="offer.recommended" class="badge badge-success badge-sm"><Icon name="lucide:award" class="h-3.5 w-3.5" />Recommended bidder</span>
                      <span v-else class="text-sm text-base-content/45">Not recommended</span>
                    </td>
                  </tr>
                  <tr>
                    <td colspan="4" class="bg-base-200/30 p-0">
                      <div class="px-5 py-3">
                        <p class="mb-2 text-sm font-medium text-base-content/70">Products and services quoted</p>
                        <div class="overflow-x-auto rounded-box border border-base-200 bg-base-100">
                          <table class="table table-xs">
                            <thead><tr><th>Product / service</th><th class="text-right">Quantity</th><th class="text-right">Unit price</th><th class="text-right">Line value</th></tr></thead>
                            <tbody>
                              <tr v-for="item in offerItems(scope, offer)" :key="`${offer.bid_uuid}:${item.key}`"><td>{{ item.name }}</td><td class="text-right tabular-nums">{{ quantity(item.quantity) }}</td><td class="text-right tabular-nums">{{ money(item.unit_price, tender.award?.currency_code || 'USD') }}</td><td class="text-right font-medium tabular-nums">{{ money(item.amount, tender.award?.currency_code || 'USD') }}</td></tr>
                              <tr v-if="!offerItems(scope, offer).length"><td colspan="4" class="text-center text-base-content/45">No product-level quote details are available.</td></tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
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
          <div v-if="awardWorkflow.standstill_ends_at" class="rounded-box border border-base-200 bg-base-200/35 p-4">
            <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div><h3 class="font-semibold">Standstill period</h3><p class="mt-1 text-sm text-base-content/55">Ends {{ formatDate(standstillDeadline) }}. Final confirmation remains locked until the period ends and every winning bidder returns a signed award letter.</p></div>
              <div v-if="!standstillComplete" class="grid grid-flow-col gap-3 text-center" aria-live="polite">
                <div><span class="font-mono text-2xl tabular-nums" :aria-label="`${standstillDays} days`">{{ standstillDays }}</span><span class="block text-xs text-base-content/50">days</span></div>
                <div><span class="font-mono text-2xl tabular-nums" :aria-label="`${standstillHours} hours`">{{ String(standstillHours).padStart(2, '0') }}</span><span class="block text-xs text-base-content/50">hours</span></div>
                <div><span class="font-mono text-2xl tabular-nums" :aria-label="`${standstillMinutes} minutes`">{{ String(standstillMinutes).padStart(2, '0') }}</span><span class="block text-xs text-base-content/50">minutes</span></div>
                <div><span class="font-mono text-2xl tabular-nums" :aria-label="`${standstillSeconds} seconds`">{{ String(standstillSeconds).padStart(2, '0') }}</span><span class="block text-xs text-base-content/50">seconds</span></div>
              </div>
              <span v-else class="badge badge-success badge-lg"><Icon name="lucide:check-circle-2" class="h-4 w-4" />Standstill complete</span>
            </div>
          </div>
          <div class="grid gap-4 lg:grid-cols-2">
            <div class="overflow-x-auto rounded-box border border-base-200"><table class="table table-sm"><thead><tr><th>Letter</th><th>Bidder</th><th>File</th></tr></thead><tbody><tr v-for="document in awardWorkflow.documents" :key="document.uuid"><td><span class="badge badge-outline badge-sm">{{ document.type === 'AWARD_LETTER' ? 'Award' : 'Rejection' }}</span></td><td>{{ document.supplier?.name }}</td><td><a v-if="document.url" :href="document.url" target="_blank" rel="noopener" class="link link-primary">{{ document.filename }}</a><span v-else>{{ document.filename }}</span></td></tr></tbody></table></div>
            <dl class="grid grid-cols-2 gap-3 rounded-box border border-base-200 p-4 text-sm"><div><dt class="text-base-content/50">Contract fee total</dt><dd class="mt-1 font-semibold">{{ money(awardWorkflow.contract_fee_amount, tender.award?.currency_code || 'USD') }}</dd></div><div><dt class="text-base-content/50">Legal source</dt><dd class="mt-1">SI 9 of 2026</dd></div><div><dt class="text-base-content/50">Reviewed</dt><dd class="mt-1">{{ formatDate(awardWorkflow.reviewed_at) }}</dd></div><div><dt class="text-base-content/50">Approved</dt><dd class="mt-1">{{ formatDate(awardWorkflow.approved_at) }}</dd></div></dl>
          </div>
          <section v-if="awardWorkflow.acceptances?.length" class="card card-border bg-base-100" aria-labelledby="signed-acceptances-heading">
            <div class="card-body gap-4 p-4">
              <div><h3 id="signed-acceptances-heading" class="card-title text-base">Signed award acceptance</h3><p class="text-sm text-base-content/55">Signed award letters returned by winning bidders.</p></div>
              <div class="overflow-x-auto rounded-box border border-base-200">
                <table class="table table-sm"><thead><tr><th>Bidder</th><th>Signed letter</th><th>Accepted</th></tr></thead><tbody><tr v-for="acceptance in awardWorkflow.acceptances" :key="acceptance.uuid"><td class="font-medium">{{ acceptance.supplier?.name || 'Winning bidder' }}</td><td><a v-if="acceptance.url" :href="acceptance.url" target="_blank" rel="noopener" class="link link-primary"><Icon name="lucide:download" class="mr-1 inline h-4 w-4" />{{ acceptance.filename }}</a><span v-else>{{ acceptance.filename }}</span></td><td>{{ formatDate(acceptance.accepted_at) }}</td></tr></tbody></table>
              </div>
              <div class="card-actions items-center justify-between border-t border-base-200 pt-4">
                <p v-if="!canConfirmFinalAward" class="text-sm text-base-content/55">{{ finalAwardBlockMessage }}</p>
                <button v-if="canConfirmFinalAward" type="button" class="btn btn-success btn-sm" :disabled="awardActionSaving || !challengeState.loaded || challengeState.hasOpenChallenge" @click="confirmFinalAward"><span v-if="awardActionSaving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:badge-check" class="h-4 w-4" />Confirm final award</button>
              </div>
            </div>
          </section>
          <div v-else-if="awardWorkflow.standstill_ends_at" role="status" class="alert"><Icon name="lucide:file-clock" class="h-5 w-5" /><span>Waiting for the winning bidder to upload the signed award acceptance.</span></div>
        </div>
      </section>

      <TendersAwardChallengePanel :key="`${tender.uuid}:${tender.award?.status || 'none'}`" :tender="tender" hide-award-summary @challenge-state="setChallengeState" @updated="loadTender" />
    </template>

    <dialog ref="awardDialog" class="modal">
      <div class="modal-box max-w-3xl">
        <h2 class="text-lg font-semibold">Create award</h2>
        <p class="mt-1 text-sm text-base-content/60">Attach one outcome letter per bidder. A winning bidder’s single award letter must cover every product or lot listed for that bidder.</p>
        <form class="mt-5 space-y-4" @submit.prevent="submitAwardDocuments">
          <div class="overflow-x-auto rounded-box border border-base-200"><table class="table table-sm"><thead><tr><th>Bidder</th><th>Outcome</th><th>Required document</th></tr></thead><tbody><tr v-for="bidder in bidders" :key="bidder.id"><td><p class="font-medium">{{ bidder.name }}</p><p v-if="bidder.awarded" class="mt-1 max-w-sm text-xs text-base-content/50">{{ bidderAwardSummary(bidder.id) }}</p></td><td><span class="badge badge-sm" :class="bidder.awarded ? 'badge-success' : 'badge-ghost'">{{ bidder.awarded ? 'Awarded' : 'Not awarded' }}</span></td><td><input type="file" accept=".pdf,.doc,.docx" class="file-input file-input-sm w-full" required @change="setAwardFile(bidder.id, $event)" /><p class="mt-1 text-xs text-base-content/45">{{ bidder.awarded ? 'One award letter covering all listed products and lots' : 'Rejection letter' }}</p></td></tr></tbody></table></div>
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
const remainingStandstillSeconds = ref(0)
let standstillTimer
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const queueStatusClass = status => ({ AWAITING_AWARD_RECOMMENDATION: 'badge-ghost', AWAITING_AWARD_GENERATION: 'badge-warning', AWAITING_AWARD_REVIEW: 'badge-info', AWAITING_AWARD_APPROVAL: 'badge-warning', AWAITING_FINAL_AWARD: 'badge-info', AWARD_GENERATED: 'badge-success' }[status] || 'badge-ghost')
const money = (amount, currency = 'USD') => new Intl.NumberFormat('en-ZW', { style: 'currency', currency: currency || 'USD' }).format(Number(amount || 0))
const quantity = value => value == null ? '—' : new Intl.NumberFormat('en-ZW', { maximumFractionDigits: 2 }).format(Number(value))
const formatDate = value => value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const scopedAwards = computed(() => tender.value?.scoped_awards ?? [])
const bidderAwardPackages = computed(() => {
  if (tender.value?.bidder_awards?.length) return tender.value.bidder_awards

  const packages = new Map()
  scopedAwards.value.forEach((scope) => {
    const supplier = scope.supplier
    const supplierId = Number(supplier?.id)
    if (!supplierId) return

    const current = packages.get(supplierId) || {
      supplier,
      currency_code: scope.currency_code || tender.value?.award?.currency_code || 'USD',
      amount: 0,
      product_count: 0,
      lot_count: 0,
      products: [],
    }
    const items = scope.items?.length
      ? scope.items
      : [{ key: scope.key, name: scope.name, quantity: scope.quantity, unit_price: scope.unit_price, amount: scope.amount }]

    items.forEach((item) => current.products.push({
      ...item,
      scope_key: scope.key,
      scope_type: scope.type,
      lot_id: scope.lot_id,
      lot_name: scope.lot_name || (scope.type === 'LOT' ? scope.name : null),
    }))
    current.amount = current.products.reduce((total, product) => total + Number(product.amount || 0), 0)
    current.product_count = current.products.length
    current.lot_count = new Set(current.products.map(product => product.lot_id).filter(Boolean)).size
    packages.set(supplierId, current)
  })

  return [...packages.values()].sort((a, b) => String(a.supplier?.name || '').localeCompare(String(b.supplier?.name || '')))
})
const awardWorkflow = computed(() => tender.value?.award_workflow ?? {})
const standstillDeadline = computed(() => {
  if (!awardWorkflow.value.standstill_ends_at) return null
  const deadline = new Date(awardWorkflow.value.standstill_ends_at)
  deadline.setHours(23, 59, 59, 999)
  return deadline
})
const standstillComplete = computed(() => Boolean(standstillDeadline.value) && remainingStandstillSeconds.value === 0)
const standstillDays = computed(() => Math.floor(remainingStandstillSeconds.value / 86400))
const standstillHours = computed(() => Math.floor((remainingStandstillSeconds.value % 86400) / 3600))
const standstillMinutes = computed(() => Math.floor((remainingStandstillSeconds.value % 3600) / 60))
const standstillSeconds = computed(() => remainingStandstillSeconds.value % 60)
const isProductBasedAward = computed(() => String(tender.value?.response_rules || '').toUpperCase() === 'SELECTED')
const canSubmitAward = computed(() => tender.value?.award?.status === 'DRAFT' && canCreateAward.value)
const canReviewCurrentAward = computed(() => tender.value?.award?.status === 'PENDING_REVIEW' && canReviewAward.value)
const canApproveCurrentAward = computed(() => tender.value?.award?.status === 'PENDING_APPROVAL' && canApproveAward.value)
const winningBidderCount = computed(() => bidders.value.filter(bidder => bidder.awarded).length)
const allWinningBiddersAccepted = computed(() => winningBidderCount.value > 0 && (awardWorkflow.value.acceptances?.length || 0) >= winningBidderCount.value)
const canConfirmFinalAward = computed(() => tender.value?.award?.status === 'PUBLISHED' && canFinalizeAward.value && standstillComplete.value && allWinningBiddersAccepted.value)
const finalAwardBlockMessage = computed(() => {
  if (!standstillComplete.value) return 'Final confirmation becomes available when the standstill period ends.'
  if (!allWinningBiddersAccepted.value) return 'Waiting for every winning bidder to return a signed award letter.'
  if (challengeState.value.hasOpenChallenge) return 'Resolve all open challenges before confirming the final award.'
  return 'You do not have permission to confirm the final award.'
})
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
const offerItems = (scope, offer) => {
  if (offer.items?.length) return offer.items
  if (scope.type === 'PRODUCT') return [{ key: scope.key, name: scope.name, quantity: offer.quantity, unit_price: offer.unit_price, amount: offer.amount }]
  return []
}
const bidderAwardSummary = (companyId) => {
  const awardPackage = bidderAwardPackages.value.find(item => Number(item.supplier?.id) === Number(companyId))
  if (!awardPackage) return 'Award package details are unavailable.'
  const names = awardPackage.products.map(product => product.name).filter(Boolean).join(', ')
  const count = Number(awardPackage.product_count || awardPackage.products.length)
  return `${count} ${count === 1 ? 'product or service' : 'products or services'}: ${names}`
}

async function loadTender() {
  loading.value = true
  loadError.value = ''
  challengeState.value = { loaded: false, hasOpenChallenge: false }
  try {
    const { data, error } = await getTenderAwardWorkspace(String(route.params.uuid))
    if (error.value) { loadError.value = error.value?.data?.message || 'The award workspace could not be loaded.'; return }
    tender.value = data.value?.data ?? null
    updateStandstillCountdown()
    if (!tender.value) loadError.value = 'Tender not found.'
  } finally { loading.value = false }
}

function updateStandstillCountdown() {
  remainingStandstillSeconds.value = standstillDeadline.value
    ? Math.max(0, Math.floor((standstillDeadline.value.getTime() - Date.now()) / 1000))
    : 0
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
  standstillTimer = window.setInterval(updateStandstillCountdown, 1000)
})
onUnmounted(() => window.clearInterval(standstillTimer))
</script>
