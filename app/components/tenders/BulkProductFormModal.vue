<template>
  <dialog ref="dialog" class="modal modal-top p-0">
    <div class="modal-box flex h-dvh max-h-dvh w-screen max-w-none flex-col rounded-none p-0">
      <header class="flex shrink-0 items-start gap-4 border-b border-base-200 px-6 py-5">
        <div class="grid h-10 w-10 shrink-0 place-items-center rounded-box bg-base-200 text-base-content/60">
          <Icon name="lucide:list-plus" class="h-5 w-5" />
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="text-lg font-semibold">Add products / services</h3>
          <p class="mt-1 text-sm text-base-content/55">Enter one or more items and save them together. The entire batch is rejected if any row is invalid.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-square btn-sm" aria-label="Close" :disabled="submitting || importing" @click="close">
          <Icon name="lucide:x" class="h-4 w-4" />
        </button>
      </header>

      <div class="min-h-0 flex-1 overflow-y-auto p-6">
        <div v-if="draftRecovered" role="alert" class="alert alert-info alert-soft mb-4">
          <Icon name="lucide:history" class="h-5 w-5 shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="font-medium">Recovered your locally saved products and services</p>
            <p class="text-xs">Last saved {{ formatDraftTime(localDraftSavedAt) }}. The draft remains on this device until the batch is added successfully.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" :disabled="submitting || importing" @click="discardDraft">Discard draft</button>
        </div>
        <p v-else-if="localDraftSavedAt" class="mb-4 inline-flex items-center gap-1.5 text-xs text-base-content/55" role="status">
          <Icon name="lucide:hard-drive-download" class="h-4 w-4 text-success" />
          Saved locally {{ formatDraftTime(localDraftSavedAt) }}
        </p>
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div class="text-sm text-base-content/60">
            <span v-if="remainingQuantity !== null">Available quantity: <strong class="text-base-content">{{ remainingQuantity }}</strong></span>
            <span v-else-if="maxBudget !== null">Available budget: <strong class="text-base-content">{{ formatMoney(maxBudget) }}</strong></span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" :disabled="rows.length >= 100 || importing" @click="addRow">
            <Icon name="lucide:plus" class="h-4 w-4" />
            Add row
          </button>
        </div>

        <section class="mb-4 rounded-field border border-base-300 bg-base-200/20 p-4">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div class="max-w-xl">
              <h4 class="text-sm font-semibold">Import from Excel</h4>
              <p class="mt-1 text-xs text-base-content/55">Use one Product Key to group a product or service with all of its specification rows.</p>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button type="button" class="btn btn-outline btn-sm" :disabled="downloadingTemplate || importing || !canImport" @click="downloadTemplate">
                <span v-if="downloadingTemplate" class="loading loading-spinner loading-xs" />
                <Icon v-else name="lucide:download" class="h-4 w-4" />
                Download Excel template
              </button>
              <input
                ref="spreadsheetFileInput"
                type="file"
                class="file-input file-input-sm w-full max-w-sm"
                accept=".xlsx,.xls,.csv"
                aria-label="Upload completed products and services template"
                :disabled="importing || downloadingTemplate || !canImport"
                @change="uploadTemplate"
              />
            </div>
          </div>
        </section>

        <div v-if="importMessage" role="alert" class="alert alert-success alert-soft mb-4 text-sm">
          <Icon name="lucide:circle-check" class="h-5 w-5" />
          <span>{{ importMessage }}</span>
        </div>

        <div v-if="errorMessage" role="alert" class="alert alert-error mb-4 text-sm">
          <Icon name="lucide:circle-alert" class="h-5 w-5" />
          <span>{{ errorMessage }}</span>
        </div>

        <div class="overflow-x-auto rounded-field border border-base-300">
          <table class="table table-sm min-w-[1320px]">
            <thead class="bg-base-200/60">
              <tr>
                <th class="w-12">#</th>
                <th>Product or service description</th>
                <th class="w-80">UNSPSC commodity</th>
                <th class="w-36">Quantity</th>
                <th class="w-44">Unit price</th>
                <th class="w-40 text-right">Row total</th>
                <th class="w-48">Specifications</th>
                <th class="w-16"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <template v-for="(row, index) in rows" :key="row.key">
                <tr>
                  <td class="text-base-content/45">{{ index + 1 }}</td>
                  <td>
                    <input v-model="row.description" type="text" class="input input-sm w-full" maxlength="5000" :aria-label="`Description for row ${index + 1}`" placeholder="e.g. Laptop computer" />
                  </td>
                  <td class="align-top">
                    <div v-if="row.unspsc_id" class="flex items-start gap-1 rounded-field border border-success/25 bg-success/5 px-2 py-1.5 text-xs">
                      <div class="min-w-0 flex-1" :title="row.unspsc?.name">
                        <strong>{{ row.unspsc?.code }}</strong>
                        <span class="ml-1 block truncate text-base-content/60">{{ row.unspsc?.name }}</span>
                      </div>
                      <button type="button" class="btn btn-ghost btn-square btn-xs" :aria-label="`Clear UNSPSC for row ${index + 1}`" @click="clearRowUnspsc(row)">
                        <Icon name="lucide:x" class="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div v-else class="space-y-1.5">
                      <div class="flex gap-1">
                        <input
                          v-model.trim="row.unspscQuery"
                          type="search"
                          class="input input-sm min-w-0 flex-1"
                          minlength="2"
                          maxlength="255"
                          :aria-label="`Search UNSPSC for row ${index + 1}`"
                          placeholder="Code or description"
                          @keydown.enter.prevent="searchRowUnspsc(row, 1)"
                        />
                        <button type="button" class="btn btn-outline btn-square btn-sm" :disabled="row.unspscSearching || row.unspscQuery.length < 2" :aria-label="`Search UNSPSC for row ${index + 1}`" @click="searchRowUnspsc(row, 1)">
                          <span v-if="row.unspscSearching" class="loading loading-spinner loading-xs" />
                          <Icon v-else name="lucide:search" class="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p v-if="row.unspscError" class="text-xs text-error">{{ row.unspscError }}</p>
                      <div v-if="row.unspscResults" class="space-y-1 rounded-field border border-base-300 bg-base-100 p-1.5">
                        <button
                          v-for="candidate in row.unspscResults.data"
                          :key="candidate.id"
                          type="button"
                          class="block w-full rounded-field px-2 py-1.5 text-left text-xs hover:bg-base-200"
                          @click="selectRowUnspsc(row, candidate)"
                        >
                          <strong>{{ candidate.code }}</strong>
                          <span class="ml-1">{{ candidate.name }}</span>
                        </button>
                        <p v-if="!row.unspscResults.data.length" class="px-2 py-1 text-xs text-base-content/50">No matching commodity codes.</p>
                        <div v-if="row.unspscResults.last_page > 1" class="flex items-center justify-between text-xs">
                          <button type="button" class="btn btn-ghost btn-xs" :disabled="row.unspscSearching || row.unspscResults.current_page <= 1" @click="searchRowUnspsc(row, row.unspscResults.current_page - 1)">Previous</button>
                          <span>{{ row.unspscResults.current_page }} / {{ row.unspscResults.last_page }}</span>
                          <button type="button" class="btn btn-ghost btn-xs" :disabled="row.unspscSearching || row.unspscResults.current_page >= row.unspscResults.last_page" @click="searchRowUnspsc(row, row.unspscResults.current_page + 1)">Next</button>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <input v-model.number="row.quantity" type="number" min="0.01" step="0.01" class="input input-sm w-full tabular-nums" :aria-label="`Quantity for row ${index + 1}`" />
                  </td>
                  <td>
                    <input v-model.number="row.unit_price" type="number" min="0.01" step="0.01" class="input input-sm w-full tabular-nums" :aria-label="`Unit price for row ${index + 1}`" />
                  </td>
                  <td class="text-right font-medium tabular-nums">{{ formatMoney(rowTotal(row)) }}</td>
                  <td>
                    <button type="button" class="btn btn-outline btn-xs" @click="toggleSpecifications(row)">
                      <Icon name="lucide:list-checks" class="h-3.5 w-3.5" />
                      {{ row.specifications.length ? `${row.specifications.length} added` : 'Add specifications' }}
                    </button>
                  </td>
                  <td class="text-right">
                    <button type="button" class="btn btn-ghost btn-square btn-sm text-error" :disabled="rows.length === 1" :aria-label="`Remove row ${index + 1}`" @click="removeRow(index)">
                      <Icon name="lucide:trash-2" class="h-4 w-4" />
                    </button>
                  </td>
                </tr>
                <tr v-if="row.specificationsOpen" class="bg-base-200/30">
                  <td colspan="8" class="p-4">
                    <div class="rounded-field border border-base-300 bg-base-100 p-4">
                      <div class="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p class="font-semibold">Specifications for product {{ index + 1 }}</p>
                          <p class="mt-1 text-xs text-base-content/55">Add multiple technical requirements suppliers must address.</p>
                        </div>
                        <button type="button" class="btn btn-outline btn-xs" :disabled="row.specifications.length >= 100" @click="addSpecification(row)">
                          <Icon name="lucide:plus" class="h-3.5 w-3.5" />
                          Add specification
                        </button>
                      </div>

                      <div class="mt-3 space-y-2">
                        <div v-for="(specification, specificationIndex) in row.specifications" :key="specification.key" class="grid gap-2 rounded-field border border-base-200 p-3 md:grid-cols-[minmax(12rem,1fr)_minmax(14rem,1.4fr)_12rem_auto] md:items-center">
                          <input v-model="specification.label" type="text" maxlength="255" class="input input-sm w-full" :aria-label="`Spec ${specificationIndex + 1} name for product ${index + 1}`" placeholder="Spec name e.g. CPU" />
                          <input v-model="specification.value" type="text" maxlength="5000" class="input input-sm w-full" :aria-label="`Required property for spec ${specificationIndex + 1} on product ${index + 1}`" placeholder="Required property e.g. Core i5" />
                          <select v-model="specification.acceptance_policy" class="select select-sm w-full" :aria-label="`Acceptance policy for specification ${specificationIndex + 1}`">
                            <option value="MANDATORY">EXACT MATCH</option>
                            <option value="EQUIVALENT_ALLOWED">Minimum to SPEC</option>
                          </select>
                          <button type="button" class="btn btn-ghost btn-square btn-sm text-error" :aria-label="`Remove specification ${specificationIndex + 1}`" @click="removeSpecification(row, specificationIndex)">
                            <Icon name="lucide:trash-2" class="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
            <tfoot class="bg-base-200/40">
              <tr>
                <th colspan="2">{{ populatedRows.length }} {{ populatedRows.length === 1 ? 'item' : 'items' }} entered</th>
                <th />
                <th class="tabular-nums">{{ totalQuantity }}</th>
                <th class="text-right">Batch total</th>
                <th class="text-right tabular-nums">{{ formatMoney(batchTotal) }}</th>
                <th />
                <th />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <footer class="modal-action m-0 shrink-0 border-t border-base-200 px-6 py-4">
        <button type="button" class="btn" :disabled="submitting || importing" @click="close">Cancel</button>
        <button type="button" class="btn btn-primary" :disabled="submitting || importing" @click="submit">
          <span v-if="submitting" class="loading loading-spinner loading-sm" />
          {{ populatedRows.length ? `Add ${populatedRows.length} ${populatedRows.length === 1 ? 'item' : 'items'}` : 'Add items' }}
        </button>
      </footer>
    </div>
    <form method="dialog" class="modal-backdrop"><button type="button" :disabled="submitting || importing" @click="close">Close</button></form>
  </dialog>
</template>

<script setup>
const props = defineProps({
  tenderUuid: { type: String, required: true },
  itemId: { type: Number, required: true },
  remainingQuantity: { type: Number, default: null },
  maxBudget: { type: Number, default: null },
})

const emit = defineEmits(['submit'])
const dialog = ref(null)
const submitting = ref(false)
const importing = ref(false)
const downloadingTemplate = ref(false)
const errorMessage = ref('')
const importMessage = ref('')
const spreadsheetFileInput = ref(null)
const identity = useSanctumUser()
const draftRecovered = ref(false)
const localDraftSavedAt = ref(null)
const draftReady = ref(false)
let nextKey = 1
let nextSpecificationKey = 1
let draftSaveTimer = null

const blankSpecification = () => ({
  key: nextSpecificationKey++,
  label: '',
  value: '',
  acceptance_policy: 'EQUIVALENT_ALLOWED',
})
const blankRow = () => ({
  key: nextKey++,
  description: '',
  unspsc_id: null,
  unspsc: null,
  unspscQuery: '',
  unspscSearching: false,
  unspscResults: null,
  unspscError: '',
  quantity: 1,
  unit_price: 0,
  specifications: [],
  specificationsOpen: false,
})
const rows = ref([blankRow(), blankRow(), blankRow()])
const rowTotal = row => Number(row.quantity || 0) * Number(row.unit_price || 0)
const populatedRows = computed(() => rows.value.filter(row => row.description.trim() || Number(row.unit_price) > 0))
const totalQuantity = computed(() => populatedRows.value.reduce((sum, row) => sum + Number(row.quantity || 0), 0))
const batchTotal = computed(() => populatedRows.value.reduce((sum, row) => sum + rowTotal(row), 0))
const canImport = computed(() => Boolean(props.tenderUuid && props.itemId != null))
const currentUserId = computed(() => identity.value?.data?.user?.id ?? identity.value?.user?.id ?? identity.value?.id ?? 'anonymous')
const draftStorageKey = computed(() => `peclient:tender-products:${currentUserId.value}:${props.tenderUuid}:${props.itemId}:v1`)

const {
  downloadTenderItemProductTemplate,
  importTenderItemProducts,
  searchTenderProductUnspsc,
} = useTenderHelper()

function formatMoney(value) {
  return Number(value || 0).toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatDraftTime(value) {
  if (!value) return 'recently'
  return new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function hasDraftData() {
  return rows.value.some(row => row.description.trim()
    || row.unspsc_id
    || Number(row.unit_price) > 0
    || row.specifications.some(specification => specification.label.trim() || specification.value.trim()))
}

function serializableRows() {
  return rows.value.map(row => ({
    description: row.description,
    unspsc_id: row.unspsc_id,
    unspsc: row.unspsc,
    unspscQuery: row.unspscQuery,
    quantity: row.quantity,
    unit_price: row.unit_price,
    specificationsOpen: row.specificationsOpen,
    specifications: row.specifications.map(specification => ({
      label: specification.label,
      value: specification.value,
      acceptance_policy: specification.acceptance_policy,
    })),
  }))
}

function hydrateRow(savedRow) {
  return {
    ...blankRow(),
    description: savedRow.description ?? '',
    unspsc_id: savedRow.unspsc_id ?? null,
    unspsc: savedRow.unspsc ?? null,
    unspscQuery: savedRow.unspscQuery ?? '',
    quantity: Number(savedRow.quantity ?? 1),
    unit_price: Number(savedRow.unit_price ?? 0),
    specificationsOpen: Boolean(savedRow.specificationsOpen),
    specifications: (savedRow.specifications ?? []).map(specification => ({
      ...blankSpecification(),
      label: specification.label ?? '',
      value: specification.value ?? '',
      acceptance_policy: specification.acceptance_policy ?? 'EQUIVALENT_ALLOWED',
    })),
  }
}

function persistDraft() {
  if (!import.meta.client || !draftReady.value) return

  try {
    if (!hasDraftData()) {
      localStorage.removeItem(draftStorageKey.value)
      localDraftSavedAt.value = null
      return
    }

    const savedAt = new Date().toISOString()
    localStorage.setItem(draftStorageKey.value, JSON.stringify({
      version: 1,
      user_id: currentUserId.value,
      tender_uuid: props.tenderUuid,
      item_id: props.itemId,
      saved_at: savedAt,
      rows: serializableRows(),
    }))
    localDraftSavedAt.value = savedAt
  } catch {
    // The form remains usable when browser storage is unavailable.
  }
}

function restoreDraft() {
  if (!import.meta.client) return false

  try {
    const raw = localStorage.getItem(draftStorageKey.value)
    const draft = raw ? JSON.parse(raw) : null
    if (draft?.version !== 1 || !Array.isArray(draft.rows) || !draft.rows.length) return false

    rows.value = draft.rows.map(hydrateRow)
    localDraftSavedAt.value = draft.saved_at ?? null
    draftRecovered.value = true
    return true
  } catch {
    return false
  }
}

function clearDraft() {
  draftReady.value = false
  draftRecovered.value = false
  localDraftSavedAt.value = null
  if (!import.meta.client) return
  try {
    localStorage.removeItem(draftStorageKey.value)
  } catch {
    // The submitted server copy remains authoritative.
  }
}

function discardDraft() {
  clearDraft()
  rows.value = [blankRow(), blankRow(), blankRow()]
  nextTick(() => { draftReady.value = true })
}

function addRow() {
  if (rows.value.length < 100) rows.value.push(blankRow())
}

function removeRow(index) {
  if (rows.value.length > 1) rows.value.splice(index, 1)
}

async function searchRowUnspsc(row, page = 1) {
  if (row.unspscQuery.trim().length < 2 || !canImport.value) return

  row.unspscSearching = true
  row.unspscError = ''
  try {
    const { data, status, error } = await searchTenderProductUnspsc(
      props.tenderUuid,
      props.itemId,
      row.unspscQuery.trim(),
      page,
    )
    if (!status.value) {
      row.unspscError = error.value?.data?.message ?? 'Could not search UNSPSC codes.'
      return
    }
    row.unspscResults = data.value?.data ?? null
  } finally {
    row.unspscSearching = false
  }
}

function selectRowUnspsc(row, candidate) {
  row.unspsc_id = candidate.id
  row.unspsc = candidate
  row.unspscQuery = `${candidate.code} ${candidate.name}`
  row.unspscResults = null
  row.unspscError = ''
}

function clearRowUnspsc(row) {
  row.unspsc_id = null
  row.unspsc = null
  row.unspscQuery = ''
  row.unspscResults = null
  row.unspscError = ''
}

function toggleSpecifications(row) {
  if (!row.specifications.length) row.specifications.push(blankSpecification())
  row.specificationsOpen = !row.specificationsOpen
}

function addSpecification(row) {
  if (row.specifications.length < 100) row.specifications.push(blankSpecification())
  row.specificationsOpen = true
}

function removeSpecification(row, index) {
  row.specifications.splice(index, 1)
  if (!row.specifications.length) row.specificationsOpen = false
}

function enteredSpecifications(row) {
  return row.specifications.filter(specification => specification.label.trim() || specification.value.trim())
}

async function downloadTemplate() {
  if (downloadingTemplate.value || importing.value || !canImport.value) return

  downloadingTemplate.value = true
  errorMessage.value = ''
  try {
    const blob = await downloadTenderItemProductTemplate(props.tenderUuid, props.itemId)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'tender-products-services-template.xlsx'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (error) {
    errorMessage.value = error?.data?.message ?? 'Could not download the Excel template.'
  } finally {
    downloadingTemplate.value = false
  }
}

async function uploadTemplate(event) {
  const file = event.target.files?.[0]
  if (!file || importing.value || !canImport.value) return

  importing.value = true
  errorMessage.value = ''
  importMessage.value = ''
  try {
    const { data, status, error } = await importTenderItemProducts(props.tenderUuid, props.itemId, file)
    if (!status.value) {
      const validationErrors = error.value?.data?.errors?.file
      errorMessage.value = Array.isArray(validationErrors)
        ? validationErrors.join(' ')
        : error.value?.data?.message ?? 'Could not import the Excel file. Check the template and try again.'
      return
    }

    const imported = data.value?.data?.products ?? []
    if (!imported.length) {
      errorMessage.value = 'No products or services were found in the Excel file.'
      return
    }

    rows.value = imported.map(product => ({
      ...blankRow(),
      description: product.description ?? '',
      unspsc_id: product.unspsc_id ?? product.unspsc?.id ?? null,
      unspsc: product.unspsc ?? null,
      unspscQuery: product.unspsc ? `${product.unspsc.code} ${product.unspsc.name}` : '',
      quantity: Number(product.quantity ?? 1),
      unit_price: Number(product.unit_price ?? 0),
      specifications: (product.specifications ?? []).map(specification => ({
        ...blankSpecification(),
        label: specification.label ?? '',
        value: specification.value ?? '',
        acceptance_policy: specification.acceptance_policy ?? 'EQUIVALENT_ALLOWED',
      })),
      specificationsOpen: false,
    }))

    const specificationCount = imported.reduce((sum, product) => sum + (product.specifications?.length ?? 0), 0)
    importMessage.value = `Loaded ${imported.length} ${imported.length === 1 ? 'product or service' : 'products or services'} and ${specificationCount} ${specificationCount === 1 ? 'specification' : 'specifications'}. Review them before adding.`
  } finally {
    importing.value = false
    event.target.value = ''
  }
}

function open() {
  draftReady.value = false
  draftRecovered.value = false
  localDraftSavedAt.value = null
  if (!restoreDraft()) rows.value = [blankRow(), blankRow(), blankRow()]
  errorMessage.value = ''
  importMessage.value = ''
  submitting.value = false
  dialog.value?.showModal()
  nextTick(() => { draftReady.value = true })
}

function close() {
  if (!submitting.value && !importing.value) dialog.value?.close()
}

function submit() {
  errorMessage.value = ''
  if (!populatedRows.value.length) {
    errorMessage.value = 'Enter at least one product or service.'
    return
  }
  if (populatedRows.value.some(row => !row.description.trim() || Number(row.quantity) <= 0 || Number(row.unit_price) <= 0)) {
    errorMessage.value = 'Every populated row requires a description, quantity greater than zero, and unit price greater than zero.'
    return
  }
  if (populatedRows.value.some(row => enteredSpecifications(row).some(specification => !specification.label.trim()))) {
    errorMessage.value = 'Every entered specification requires a specification name.'
    return
  }
  if (props.remainingQuantity !== null && totalQuantity.value > props.remainingQuantity) {
    errorMessage.value = `The batch quantity cannot exceed the available quantity of ${props.remainingQuantity}.`
    return
  }
  if (props.maxBudget !== null && batchTotal.value > props.maxBudget) {
    errorMessage.value = `The batch total cannot exceed the available budget of ${formatMoney(props.maxBudget)}.`
    return
  }

  emit('submit', populatedRows.value.map((row, index) => ({
    description: row.description.trim(),
    unspsc_id: row.unspsc_id,
    quantity: Number(row.quantity),
    unit_price: Number(row.unit_price),
    sort_order: index,
    specifications: enteredSpecifications(row).map((specification, specificationIndex) => ({
      label: specification.label.trim(),
      value: specification.value.trim(),
      acceptance_policy: specification.acceptance_policy,
      sort_order: specificationIndex,
    })),
  })))
}

function setSubmitting(value) {
  submitting.value = value
}

function setError(value) {
  errorMessage.value = value || ''
}

watch(rows, () => {
  if (!draftReady.value) return
  clearTimeout(draftSaveTimer)
  draftSaveTimer = setTimeout(persistDraft, 400)
}, { deep: true })

onBeforeUnmount(() => clearTimeout(draftSaveTimer))

defineExpose({ open, close, clearDraft, setSubmitting, setError })
</script>
