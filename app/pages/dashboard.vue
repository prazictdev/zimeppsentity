<template>
  <div class="w-full space-y-6">
    <div v-if="loading" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="index in 6" :key="index" class="skeleton h-32 rounded-2xl" />
    </div>

    <div v-else-if="errorMessage" class="alert alert-error border border-error/30 bg-error/10">
      <Icon name="lucide:circle-alert" class="h-5 w-5" />
      <span>{{ errorMessage }}</span>
      <button type="button" class="btn btn-sm" @click="loadDashboard">Retry</button>
    </div>

    <template v-else>
      <AnnualprocurementplansReturnAlert :transitions="planTransitions" :plan-uuid="plan?.uuid" />
      <section v-if="evaluationWarnings.length" class="rounded-2xl border-2 border-red-600 bg-red-50 p-4 text-red-950 shadow-sm" aria-labelledby="evaluation-deadline-heading">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-700 text-white">
            <Icon name="lucide:timer-off" class="h-6 w-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h2 id="evaluation-deadline-heading" class="text-lg font-bold">Evaluation deadline action required</h2>
            <p class="mt-1 text-sm text-red-800">Complete these evaluations within the statutory window or send a justified extension request to PRAZ.</p>
            <div class="mt-3 grid gap-2 xl:grid-cols-2">
              <article v-for="tender in evaluationWarnings" :key="tender.uuid" class="rounded-xl border border-red-300 bg-white p-3">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="truncate font-semibold">{{ tender.title }}</p>
                    <p class="mt-0.5 text-xs text-red-700">{{ tender.tendernumber || 'Tender' }} · Deadline {{ formatDate(tender.deadline) }}</p>
                  </div>
                  <span class="badge border-0 bg-red-700 text-white">
                    {{ tender.is_overdue ? `${Math.abs(tender.days_remaining)} days overdue` : `${tender.days_remaining} days left` }}
                  </span>
                </div>
                <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p v-if="tender.latest_request?.status === 'PENDING'" class="text-xs font-medium text-amber-700">PRAZ decision pending</p>
                  <p v-else-if="tender.approved_extension_days" class="text-xs text-red-700">Includes {{ tender.approved_extension_days }} approved extension days</p>
                  <span v-else />
                  <button
                    v-if="can('can.review.petenders')"
                    type="button"
                    class="btn btn-sm border-red-700 bg-red-700 text-white hover:border-red-800 hover:bg-red-800"
                    :disabled="!tender.can_apply"
                    @click="openExtensionRequest(tender)"
                  >
                    {{ tender.can_apply ? 'Request extension' : 'Request pending' }}
                  </button>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>
      <section v-if="bidBondWarnings.length" class="rounded-2xl border-2 border-red-500 bg-red-50 p-4 text-red-950 shadow-sm">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
            <Icon name="lucide:triangle-alert" class="h-6 w-6" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-lg font-bold">Immediate bid-bond action required</p>
            <p class="mt-1 text-sm text-red-800">
              {{ bidBondWarningSummary }} Review these unawarded tenders and either proceed with the award or request a 30-day extension.
            </p>
            <div class="mt-3 grid gap-2 lg:grid-cols-2">
              <NuxtLink
                v-for="tender in bidBondWarnings.slice(0, 4)"
                :key="tender.uuid"
                to="/bid-bonds"
                class="flex items-center justify-between gap-3 rounded-xl border border-red-300 bg-white/80 px-3 py-2 transition hover:border-red-500 hover:bg-white"
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold">{{ tender.title }}</p>
                  <p class="truncate text-xs text-red-700">{{ tender.reference || 'Tender' }} · Maturity {{ formatDate(tender.maturity_date) }}</p>
                </div>
                <span class="badge shrink-0 border-0 bg-red-600 text-white">
                  {{ tender.maturity_status === 'MATURED' ? `${Math.abs(tender.days_to_maturity)} days overdue` : `${tender.days_to_maturity} days left` }}
                </span>
              </NuxtLink>
            </div>
          </div>
          <NuxtLink to="/bid-bonds" class="btn btn-sm border-red-700 bg-red-700 text-white hover:border-red-800 hover:bg-red-800">
            Manage bid bonds
            <Icon name="lucide:arrow-right" class="h-4 w-4" />
          </NuxtLink>
        </div>
      </section>

      <section v-if="planChecked && !planApproved" class="rounded-2xl border p-4" :class="planFound ? 'border-warning/30 bg-warning/10' : 'border-error/25 bg-error/5'">
        <div class="flex items-start gap-3">
          <div class="rounded-xl p-2" :class="planFound ? 'bg-warning/15 text-warning' : 'bg-error/10 text-error'">
            <Icon name="lucide:triangle-alert" class="h-5 w-5" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="font-semibold">{{ planFound ? `${currentYear} Annual Procurement Plan is not yet approved` : `No Annual Procurement Plan found for ${currentYear}` }}</p>
            <p class="mt-1 text-sm text-base-content/65">
              {{ planFound ? `Current status: ${humanize(plan?.status)}. If you want to create a tender before the APP is approved, first create a Provisional Procurement exemption. After PRAZ approves it, create the tender from the approved exemption.` : 'If you want to create a tender before the APP is approved, first create a Provisional Procurement exemption. After PRAZ approves it, create the tender from the approved exemption.' }}
            </p>
          </div>
          <NuxtLink to="/exemptions" class="btn btn-outline btn-sm">Apply for exemption</NuxtLink>
        </div>
      </section>

      <section aria-labelledby="pe-overview-heading">
        <h2 id="pe-overview-heading" class="mb-3 text-lg font-bold">Overview</h2>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <NuxtLink v-for="kpi in kpis" :key="kpi.label" :to="kpi.to" class="stats border border-base-300 bg-base-100 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
            <div class="stat min-w-0 p-4">
              <div class="stat-figure">
                <span class="flex h-11 w-11 items-center justify-center rounded-box" :class="[kpi.bg, kpi.color]">
                  <Icon :name="kpi.icon" class="h-5 w-5" />
                </span>
              </div>
              <div class="stat-title text-sm">{{ kpi.label }}</div>
              <div class="stat-value text-3xl tabular-nums">{{ kpi.value }}</div>
              <div class="stat-desc mt-1 truncate">{{ kpi.caption }}</div>
            </div>
          </NuxtLink>
        </div>
      </section>

      <section class="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.85fr)]">
        <div class="space-y-6">
          <div class="rounded-2xl border border-base-200 bg-base-100 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 px-5 py-4">
              <div><h2 class="font-semibold">Tender lifecycle</h2><p class="text-xs text-base-content/50">Distribution of {{ stats.total_tenders ?? 0 }} tenders created in {{ currentYear }}</p></div>
              <NuxtLink to="/tenders" class="btn btn-ghost btn-sm">View all <Icon name="lucide:arrow-up-right" class="h-4 w-4" /></NuxtLink>
            </div>
            <div class="space-y-4 p-5">
              <div v-if="!statusBreakdown.length" class="py-8 text-center text-sm text-base-content/45">No tender activity recorded this year.</div>
              <div v-for="row in statusBreakdown" :key="row.status" class="grid grid-cols-[minmax(120px,180px)_1fr_42px] items-center gap-3">
                <div class="min-w-0"><p class="truncate text-sm font-medium">{{ humanize(row.status) }}</p><p class="text-xs text-base-content/45">{{ row.percent }}%</p></div>
                <div class="h-2.5 overflow-hidden rounded-full bg-base-200"><div class="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" :style="{ width: `${Math.max(row.percent, row.count ? 3 : 0)}%` }" /></div>
                <span class="text-right text-sm font-semibold">{{ row.count }}</span>
              </div>
            </div>
          </div>

          <div class="rounded-2xl border border-base-200 bg-base-100 shadow-sm">
            <div class="flex items-center justify-between border-b border-base-200 px-5 py-4">
              <div><h2 class="font-semibold">Recent tenders</h2><p class="text-xs text-base-content/50">Latest procurement activity in your organisation</p></div>
              <NuxtLink to="/tenders" class="btn btn-outline btn-sm">All tenders</NuxtLink>
            </div>
            <div class="overflow-x-auto">
              <table class="table table-sm">
                <thead><tr><th>Tender</th><th>Method</th><th>Status</th><th>Updated</th><th /></tr></thead>
                <tbody>
                  <tr v-if="!recentTenders.length"><td colspan="5" class="py-10 text-center text-base-content/45">No tenders created this year.</td></tr>
                  <tr v-for="tender in recentTenders" :key="tender.uuid" class="hover:bg-base-200/30">
                    <td><p class="max-w-[280px] truncate font-medium">{{ tender.title }}</p><p class="font-mono text-xs text-base-content/45">{{ tender.tendernumber || 'Draft reference' }}</p></td>
                    <td class="text-xs text-base-content/60">{{ tender.procurementmethod?.name || '—' }}</td>
                    <td><span class="badge badge-sm" :class="statusBadgeClass(tender.status)">{{ humanize(tender.status) }}</span></td>
                    <td class="whitespace-nowrap text-xs text-base-content/50">{{ formatDate(tender.updated_at) }}</td>
                    <td class="text-right"><NuxtLink :to="`/tenders/${tender.uuid}`" class="btn btn-ghost btn-xs btn-square" aria-label="View tender"><Icon name="lucide:arrow-right" class="h-4 w-4" /></NuxtLink></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside class="space-y-6">
          <div class="rounded-2xl border border-base-200 bg-base-100 p-5 shadow-sm">
            <div class="flex items-start justify-between gap-3">
              <div><h2 class="font-semibold">Annual plan performance</h2><p class="text-xs text-base-content/50">{{ planSummary.currency || 'Plan currency unavailable' }}</p></div>
              <span class="badge badge-sm" :class="planApproved ? 'badge-success' : 'badge-warning'">{{ humanize(plan?.status || 'NOT CAPTURED') }}</span>
            </div>
            <div class="mt-5 grid grid-cols-2 gap-4">
              <div><p class="text-xs text-base-content/50">Plan value</p><p class="mt-1 text-lg font-bold">{{ formatMoney(planSummary.total_value) }}</p></div>
              <div><p class="text-xs text-base-content/50">Tender value</p><p class="mt-1 text-lg font-bold">{{ formatMoney(stats.tender_value) }}</p></div>
            </div>
            <div class="mt-5">
              <div class="mb-2 flex justify-between text-xs"><span>Value committed to tenders</span><span class="font-semibold">{{ planSummary.tender_commitment_percent || 0 }}%</span></div>
              <progress class="progress progress-success w-full" :value="Math.min(100, planSummary.tender_commitment_percent || 0)" max="100" />
            </div>
            <div class="mt-4">
              <div class="mb-2 flex justify-between text-xs"><span>APP line items utilized</span><span class="font-semibold">{{ planSummary.utilized_items || 0 }} / {{ planSummary.items || 0 }}</span></div>
              <progress class="progress progress-info w-full" :value="planItemPercent" max="100" />
            </div>
            <NuxtLink to="/annualprocurementplans" class="btn btn-outline btn-sm mt-5 w-full">Open annual plan</NuxtLink>
          </div>

          <div class="rounded-2xl border border-base-200 bg-base-100 shadow-sm">
            <div class="border-b border-base-200 px-5 py-4"><h2 class="font-semibold">Upcoming deadlines</h2><p class="text-xs text-base-content/50">Published tenders closing soon</p></div>
            <div class="divide-y divide-base-200 px-5">
              <div v-if="!upcomingDeadlines.length" class="py-8 text-center text-sm text-base-content/45">No upcoming closing deadlines.</div>
              <NuxtLink v-for="deadline in upcomingDeadlines" :key="deadline.uuid" :to="`/tenders/${deadline.uuid}`" class="flex items-center gap-3 py-4 hover:text-primary">
                <div class="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-warning/10 text-warning"><span class="text-sm font-bold">{{ deadline.days_remaining }}</span><span class="text-[9px] uppercase">days</span></div>
                <div class="min-w-0 flex-1"><p class="truncate text-sm font-medium">{{ deadline.title }}</p><p class="mt-0.5 text-xs text-base-content/45">{{ deadline.tendernumber || 'Tender' }} · {{ formatDate(deadline.deadline) }}</p></div>
                <Icon name="lucide:chevron-right" class="h-4 w-4 text-base-content/30" />
              </NuxtLink>
            </div>
          </div>

          <div class="rounded-2xl border border-base-200 bg-base-100 shadow-sm">
            <div class="border-b border-base-200 px-5 py-4"><h2 class="font-semibold">Procurement method mix</h2><p class="text-xs text-base-content/50">Top methods used this year</p></div>
            <div class="space-y-4 p-5">
              <div v-if="!methodBreakdown.length" class="py-4 text-center text-sm text-base-content/45">No procurement methods used yet.</div>
              <div v-for="method in methodBreakdown" :key="method.id">
                <div class="mb-1.5 flex justify-between gap-3 text-xs"><span class="truncate font-medium">{{ method.name }}</span><span>{{ method.count }}</span></div>
                <div class="h-2 overflow-hidden rounded-full bg-base-200"><div class="h-full rounded-full bg-primary" :style="{ width: `${methodPercent(method.count)}%` }" /></div>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </template>

    <dialog ref="extensionDialog" class="modal">
      <div class="modal-box max-w-xl">
        <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-3 top-3" aria-label="Close">✕</button></form>
        <h2 class="text-xl font-bold">Request evaluation extension</h2>
        <p class="mt-1 text-sm text-base-content/60">{{ selectedEvaluation?.title }}</p>
        <div v-if="extensionError" class="alert alert-error mt-4 text-sm"><Icon name="lucide:circle-alert" class="h-4 w-4" />{{ extensionError }}</div>
        <form class="mt-5 space-y-4" @submit.prevent="submitExtensionRequest">
          <label class="form-control w-full">
            <span class="label-text mb-1 font-medium">Days requested</span>
            <input v-model.number="extensionForm.requested_days" type="number" min="1" max="90" required class="input input-bordered w-full" />
          </label>
          <label class="form-control w-full">
            <span class="label-text mb-1 font-medium">Justification</span>
            <textarea v-model.trim="extensionForm.justification" required minlength="20" maxlength="5000" rows="5" class="textarea textarea-bordered w-full" placeholder="Explain why the evaluation cannot be completed by the current deadline." />
            <span class="mt-1 text-xs text-base-content/50">Minimum 20 characters. This statement is sent to PRAZ.</span>
          </label>
          <div class="modal-action">
            <button type="button" class="btn btn-ghost" :disabled="submittingExtension" @click="extensionDialog?.close()">Cancel</button>
            <button type="submit" class="btn btn-error text-white" :disabled="submittingExtension || extensionForm.justification.length < 20">
              <span v-if="submittingExtension" class="loading loading-spinner loading-sm" />
              Send to PRAZ
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } })
useHead({ title: 'Dashboard' })

const { getCompanyPlan } = useDashboardHelper()
const { getTransitions } = useAnnualprocurementplanHelper()
const { list: listBidBonds } = useBidBondManagement()
const { requestExtension } = useEvaluationExtensionHelper()
const { can } = useCheckPermission()

const loading = ref(true)
const errorMessage = ref('')
const planChecked = ref(false)
const planFound = ref(false)
const plan = ref(null)
const planTransitions = ref([])
const currentYear = ref(new Date().getFullYear())
const stats = ref({})
const planSummary = ref({})
const statusBreakdown = ref([])
const methodBreakdown = ref([])
const upcomingDeadlines = ref([])
const recentTenders = ref([])
const bidBondTenders = ref([])
const evaluationWarnings = ref([])
const extensionDialog = ref(null)
const selectedEvaluation = ref(null)
const submittingExtension = ref(false)
const extensionError = ref('')
const extensionForm = reactive({ requested_days: 1, justification: '' })

const planClassName = computed(() => plan.value?.procurementclass?.name ?? null)
const planApproved = computed(() => ['ACTIVE', 'AUTHORIZED'].includes(String(plan.value?.status ?? '')))
const planItemPercent = computed(() => planSummary.value.items > 0 ? Math.round((planSummary.value.utilized_items / planSummary.value.items) * 100) : 0)
const maxMethodCount = computed(() => Math.max(1, ...methodBreakdown.value.map(item => Number(item.count || 0))))
const bidBondWarnings = computed(() => bidBondTenders.value
  .filter(tender => !tender.awarded && ['MATURED', 'DUE_SOON'].includes(tender.maturity_status))
  .sort((left, right) => Number(left.days_to_maturity) - Number(right.days_to_maturity)))
const bidBondWarningSummary = computed(() => {
  const lapsed = bidBondWarnings.value.filter(tender => tender.maturity_status === 'MATURED').length
  const dueSoon = bidBondWarnings.value.length - lapsed
  const parts = []
  if (lapsed) parts.push(`${lapsed} ${lapsed === 1 ? 'tender has' : 'tenders have'} lapsed bid bonds`)
  if (dueSoon) parts.push(`${dueSoon} ${dueSoon === 1 ? 'tender is' : 'tenders are'} approaching maturity`)
  return `${parts.join(' and ')}.`
})

const kpis = computed(() => [
  { label: 'Total tenders', value: stats.value.total_tenders ?? 0, caption: `${currentYear.value} procurement activity`, icon: 'lucide:files', color: 'text-sky-700', bg: 'bg-sky-100', to: '/tenders' },
  { label: 'Awaiting approval', value: stats.value.awaiting_approval ?? 0, caption: 'Require an approval decision', icon: 'lucide:clock-3', color: 'text-amber-700', bg: 'bg-amber-100', to: '/tenders/awaiting-approval' },
  { label: 'Live tenders', value: stats.value.live_tenders ?? 0, caption: 'Open to supplier responses', icon: 'lucide:radio-tower', color: 'text-emerald-700', bg: 'bg-emerald-100', to: '/tenders?status=PUBLISHED' },
  { label: 'In evaluation', value: stats.value.in_evaluation ?? 0, caption: 'Closed, opened or being evaluated', icon: 'lucide:clipboard-check', color: 'text-violet-700', bg: 'bg-violet-100', to: '/tenders?status=UNDER_EVALUATION' },
  { label: 'Awards', value: stats.value.awarded ?? 0, caption: 'Award and contracting stages', icon: 'lucide:award', color: 'text-rose-700', bg: 'bg-rose-100', to: '/awards' },
  ...(can('can.access.peusers')
    ? [{ label: 'Organisation users', value: stats.value.active_users ?? 0, caption: 'Users connected to this account', icon: 'lucide:users', color: 'text-cyan-700', bg: 'bg-cyan-100', to: '/organisationusers' }]
    : []),
])

function humanize(value) {
  return String(value ?? '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, character => character.toUpperCase())
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-ZW', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatMoney(value) {
  const amount = Number(value || 0)
  const currency = planSummary.value.currency || 'USD'
  return new Intl.NumberFormat('en-ZW', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
}

function methodPercent(count) {
  return Math.max(4, Math.round((Number(count || 0) / maxMethodCount.value) * 100))
}

function statusBadgeClass(status) {
  const value = String(status ?? '').toUpperCase()
  if (['DRAFT', 'METHOD_DETERMINED'].includes(value)) return 'badge-ghost'
  if (value.includes('PENDING')) return 'badge-warning'
  if (value === 'PUBLISHED') return 'badge-success'
  if (['SUBMISSIONS_CLOSED', 'OPENED', 'UNDER_EVALUATION', 'EVALUATED'].includes(value)) return 'badge-info'
  if (['AWARDED', 'CONTRACTED'].includes(value)) return 'badge-primary'
  if (['CANCELLED', 'SUSPENDED'].includes(value)) return 'badge-error'
  return 'badge-neutral'
}

function openExtensionRequest(tender) {
  selectedEvaluation.value = tender
  extensionForm.requested_days = 1
  extensionForm.justification = ''
  extensionError.value = ''
  extensionDialog.value?.showModal()
}

async function submitExtensionRequest() {
  if (!selectedEvaluation.value) return
  submittingExtension.value = true
  extensionError.value = ''
  const result = await requestExtension(selectedEvaluation.value.uuid, { ...extensionForm })
  submittingExtension.value = false
  if (!result.ok) {
    extensionError.value = result.error?.data?.message || result.error?.response?._data?.message || 'Unable to send the extension request.'
    return
  }
  extensionDialog.value?.close()
  await loadDashboard()
}

async function loadDashboard() {
  loading.value = true
  errorMessage.value = ''
  planTransitions.value = []
  const [dashboardResult, bondResult] = await Promise.all([
    getCompanyPlan(),
    can('can.access.bidbonds') ? listBidBonds(1, 100) : null,
  ])
  const { data, error } = dashboardResult
  if (error.value) {
    errorMessage.value = error.value?.data?.message || 'Unable to load dashboard information.'
    loading.value = false
    planChecked.value = true
    return
  }

  bidBondTenders.value = bondResult?.ok ? (bondResult.data?.data?.data ?? []) : []
  const payload = data.value?.data ?? {}
  plan.value = payload.plan ?? null
  if (plan.value?.uuid) {
    const history = await getTransitions(plan.value.uuid)
    if (!history.error.value) planTransitions.value = history.data.value?.data ?? []
  }
  currentYear.value = payload.year ?? currentYear.value
  planFound.value = Boolean(payload.has_plan)
  stats.value = payload.stats ?? {}
  planSummary.value = payload.plan_summary ?? {}
  statusBreakdown.value = payload.status_breakdown ?? []
  methodBreakdown.value = payload.method_breakdown ?? []
  upcomingDeadlines.value = payload.upcoming_deadlines ?? []
  recentTenders.value = payload.recent_tenders ?? []
  evaluationWarnings.value = payload.evaluation_deadline_warnings ?? []
  planChecked.value = true
  loading.value = false
}

onMounted(loadDashboard)
</script>
