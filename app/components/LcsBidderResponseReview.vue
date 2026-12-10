<template>
  <dialog ref="dialog" class="modal">
    <div class="modal-box flex h-[92vh] w-11/12 max-w-7xl flex-col overflow-hidden p-0">
      <header class="flex items-start justify-between gap-4 border-b border-base-200 p-4 sm:p-5">
        <div>
          <h2 class="text-lg font-semibold">Bidder responses and evaluations</h2>
          <p class="mt-1 text-sm text-base-content/60">Review each submitted response alongside the committee decisions recorded for it.</p>
        </div>
        <button type="button" class="btn btn-circle btn-ghost btn-sm" aria-label="Close review" @click="close">
          <Icon name="lucide:x" class="h-5 w-5" />
        </button>
      </header>

      <div v-if="loading" class="flex flex-1 items-center justify-center gap-2">
        <span class="loading loading-spinner loading-md" />
        Loading bidder responses…
      </div>

      <div v-else-if="errorMessage" class="flex flex-1 items-center justify-center p-6">
        <div role="alert" class="alert alert-error max-w-2xl">
          <Icon name="lucide:triangle-alert" class="h-5 w-5" />
          <span>{{ errorMessage }}</span>
        </div>
      </div>

      <div v-else class="grid min-h-0 flex-1 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside class="overflow-y-auto border-b border-base-200 bg-base-200/40 p-3 lg:border-r lg:border-b-0">
          <p class="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-base-content/50">Bidders</p>
          <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            <button
              v-for="bid in bids"
              :key="bid.uuid"
              type="button"
              class="rounded-box border p-3 text-left transition-colors"
              :class="selectedBid?.uuid === bid.uuid ? 'border-primary bg-base-100' : 'border-base-300 bg-base-100/60 hover:border-base-content/30'"
              @click="selectBid(bid)"
            >
              <span class="block truncate font-medium">{{ bid.bidder?.name || 'Unnamed bidder' }}</span>
              <span class="mt-1 block text-xs text-base-content/55">{{ completionCount(bid.uuid) }} of {{ votingResponses.length }} evaluations</span>
              <span class="mt-2 badge badge-sm" :class="completionCount(bid.uuid) === votingResponses.length ? 'badge-success' : 'badge-warning'">
                {{ completionCount(bid.uuid) === votingResponses.length ? 'Evaluated' : 'Pending evaluations' }}
              </span>
            </button>
          </div>
        </aside>

        <main v-if="selectedBid" class="min-h-0 overflow-y-auto p-4 sm:p-5">
          <div class="flex flex-col gap-2 border-b border-base-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 class="text-xl font-semibold">{{ selectedBid.bidder?.name }}</h3>
              <p class="mt-1 text-sm text-base-content/60">Submitted response and evaluator outcomes</p>
            </div>
            <span v-if="selectedBid.financial_amount !== null && selectedBid.financial_amount !== undefined" class="badge badge-outline">
              {{ money(selectedBid.financial_amount, selectedBid.currency_code) }}
            </span>
          </div>

          <section class="mt-5">
            <h4 class="font-semibold">Committee evaluations</h4>
            <div class="mt-3 overflow-x-auto rounded-box border border-base-200">
              <table class="table table-sm">
                <thead><tr><th>Evaluator</th><th>Committee role</th><th>Decision</th><th>Comments</th><th>Completed</th></tr></thead>
                <tbody>
                  <tr v-for="row in selectedEvaluations" :key="row.uuid">
                    <td><p class="font-medium">{{ row.name }}</p><p class="text-xs text-base-content/50">{{ row.email }}</p></td>
                    <td><span>{{ row.role || 'Committee member' }}</span><span v-if="row.is_chairperson" class="badge badge-primary badge-xs ml-2">Chair</span></td>
                    <td>
                      <span v-if="!row.is_voting" class="badge badge-ghost badge-sm">Not required</span>
                      <span v-else-if="row.response" class="badge badge-sm" :class="row.response.compliant ? 'badge-success' : 'badge-error'">{{ row.response.compliant ? 'Compliant' : 'Not compliant' }}</span>
                      <span v-else class="badge badge-warning badge-sm">Not evaluated</span>
                    </td>
                    <td class="max-w-sm whitespace-pre-wrap text-sm">{{ row.response?.comments || '—' }}</td>
                    <td class="whitespace-nowrap text-xs">{{ formatDate(row.response?.completed_at) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section class="mt-6">
            <div class="flex items-center justify-between gap-3">
              <h4 class="font-semibold">Submitted bidder response</h4>
              <button type="button" class="btn btn-outline btn-sm" :disabled="documentsLoading" @click="loadDocuments(selectedBid.uuid, true)">
                <Icon name="lucide:refresh-cw" class="h-4 w-4" />Refresh
              </button>
            </div>

            <div v-if="documentsLoading" class="mt-4 flex items-center gap-2 rounded-box border border-base-200 p-6">
              <span class="loading loading-spinner loading-sm" />Loading submitted response…
            </div>
            <div v-else-if="documentsError" role="alert" class="alert alert-error mt-4"><Icon name="lucide:triangle-alert" class="h-5 w-5" /><span>{{ documentsError }}</span></div>
            <div v-else class="mt-4 space-y-5">
              <ResponseTable title="Eligibility responses" :rows="review.eligibility" />
              <ResponseTable title="Technical responses" :rows="review.technical" />

              <div>
                <h5 class="text-sm font-semibold">Specification compliance</h5>
                <div class="mt-2 overflow-x-auto rounded-box border border-base-200">
                  <table class="table table-sm">
                    <thead><tr><th>Item</th><th>Requirement</th><th>Offered response</th><th>Status</th></tr></thead>
                    <tbody>
                      <tr v-for="row in review.specifications" :key="row.uuid">
                        <td>{{ [row.lot, row.product].filter(Boolean).join(' · ') || '—' }}</td>
                        <td>{{ row.specification }}<span v-if="row.required_value">: {{ row.required_value }}</span></td>
                        <td>{{ row.offered_value || row.manufacturer_model || row.explanation || '—' }}</td>
                        <td><span class="badge badge-sm" :class="row.status === 'COMPLIANT' ? 'badge-success' : 'badge-warning'">{{ humanize(row.status) }}</span></td>
                      </tr>
                      <tr v-if="!review.specifications.length"><td colspan="4" class="py-6 text-center text-base-content/45">No specification responses recorded.</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h5 class="text-sm font-semibold">Submitted documents</h5>
                <div class="mt-2 grid gap-3 md:grid-cols-[300px_minmax(0,1fr)]">
                  <div class="space-y-2">
                    <button v-for="document in documents" :key="document.uuid" type="button" class="btn h-auto min-h-12 w-full justify-start whitespace-normal text-left" :class="activeDocument?.uuid === document.uuid ? 'btn-primary' : 'btn-outline'" @click="activeDocument = document">
                      <Icon name="lucide:file-text" class="h-4 w-4 shrink-0" />{{ document.title || document.file_name }}
                    </button>
                    <p v-if="!documents.length" class="rounded-box border border-dashed border-base-300 p-4 text-sm text-base-content/50">No documents were attached.</p>
                  </div>
                  <div class="min-h-80 overflow-hidden rounded-box border border-base-200 bg-base-200/40">
                    <img v-if="activeDocument?.mime_type?.startsWith('image/')" :src="activeDocument.url" class="mx-auto max-h-[560px] max-w-full object-contain" :alt="activeDocument.title || activeDocument.file_name">
                    <iframe v-else-if="activeDocument" :src="activeDocument.url" class="h-[560px] w-full bg-white" :title="activeDocument.title || activeDocument.file_name" />
                    <div v-else class="flex h-80 items-center justify-center text-sm text-base-content/45">Select a document to preview it.</div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop"><button>close</button></form>
  </dialog>
</template>

<script setup>
import ResponseTable from '~/components/lcs/ResponseTable.vue'
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

const props = defineProps({
  tenderUuid: { type: String, required: true },
  workspace: { type: Object, required: true },
})

const api = useLeastCostSelectionApi()
const dialog = ref(null)
const loading = ref(false)
const errorMessage = ref('')
const committeeResponses = ref([])
const selectedBid = ref(null)
const documentsLoading = ref(false)
const documentsError = ref('')
const documents = ref([])
const activeDocument = ref(null)
const review = ref({ eligibility: [], technical: [], specifications: [] })
const bids = computed(() => props.workspace?.bids ?? [])
const votingResponses = computed(() => committeeResponses.value.filter(member => member.is_voting !== false))
const selectedEvaluations = computed(() => committeeResponses.value.map(member => ({
  ...member,
  response: member.responses?.find(response => response.bid_uuid === selectedBid.value?.uuid) ?? null,
})))

const completionCount = bidUuid => votingResponses.value.filter(member => member.responses?.some(response => response.bid_uuid === bidUuid)).length
const humanize = value => String(value || 'Not recorded').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const formatDate = value => value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
const money = (amount, currency = 'USD') => {
  try { return new Intl.NumberFormat('en-ZW', { style: 'currency', currency: currency || 'USD' }).format(Number(amount || 0)) }
  catch { return `${currency || ''} ${Number(amount || 0).toLocaleString('en-ZW')}`.trim() }
}

async function open() {
  dialog.value?.showModal()
  if (!committeeResponses.value.length) await load()
}

function close() { dialog.value?.close() }

async function load() {
  loading.value = true
  errorMessage.value = ''
  const result = await api.chairResponses(props.tenderUuid)
  if (result.ok) {
    committeeResponses.value = result.data ?? []
    await selectBid(selectedBid.value ?? bids.value[0])
  } else errorMessage.value = result.error
  loading.value = false
}

async function selectBid(bid) {
  if (!bid) return
  selectedBid.value = bid
  await loadDocuments(bid.uuid)
}

async function loadDocuments(bidUuid, force = false) {
  if (!bidUuid || (!force && selectedBid.value?.uuid !== bidUuid)) return
  documentsLoading.value = true
  documentsError.value = ''
  documents.value = []
  activeDocument.value = null
  review.value = { eligibility: [], technical: [], specifications: [] }
  const result = await api.documents(props.tenderUuid, bidUuid)
  if (result.ok) {
    review.value = {
      eligibility: result.data?.eligibility ?? [],
      technical: result.data?.technical ?? [],
      specifications: result.data?.specifications ?? [],
    }
    documents.value = result.data?.documents ?? []
    activeDocument.value = documents.value[0] ?? null
  } else documentsError.value = result.error
  documentsLoading.value = false
}

defineExpose({ open })
</script>
