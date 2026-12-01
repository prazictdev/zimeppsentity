<template>
  <dialog ref="dialog" class="modal">
    <div class="modal-box max-w-6xl p-0">
      <header class="flex items-start gap-4 border-b border-base-200 px-6 py-5">
        <div class="grid h-10 w-10 shrink-0 place-items-center rounded-box bg-base-200 text-base-content/60">
          <Icon name="lucide:list-plus" class="h-5 w-5" />
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="text-lg font-semibold">Bulk add products / services</h3>
          <p class="mt-1 text-sm text-base-content/55">Enter several items and save them together. The entire batch is rejected if any row is invalid.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-square btn-sm" aria-label="Close" :disabled="submitting" @click="close">
          <Icon name="lucide:x" class="h-4 w-4" />
        </button>
      </header>

      <div class="max-h-[65vh] overflow-y-auto p-6">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div class="text-sm text-base-content/60">
            <span v-if="remainingQuantity !== null">Available quantity: <strong class="text-base-content">{{ remainingQuantity }}</strong></span>
            <span v-else-if="maxBudget !== null">Available budget: <strong class="text-base-content">{{ formatMoney(maxBudget) }}</strong></span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" :disabled="rows.length >= 100" @click="addRow">
            <Icon name="lucide:plus" class="h-4 w-4" />
            Add row
          </button>
        </div>

        <div v-if="errorMessage" role="alert" class="alert alert-error mb-4 text-sm">
          <Icon name="lucide:circle-alert" class="h-5 w-5" />
          <span>{{ errorMessage }}</span>
        </div>

        <div class="overflow-x-auto rounded-field border border-base-300">
          <table class="table table-sm min-w-[760px]">
            <thead class="bg-base-200/60">
              <tr>
                <th class="w-12">#</th>
                <th>Product or service description</th>
                <th class="w-36">Quantity</th>
                <th class="w-44">Unit price</th>
                <th class="w-40 text-right">Row total</th>
                <th class="w-16"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="row.key">
                <td class="text-base-content/45">{{ index + 1 }}</td>
                <td>
                  <input v-model="row.description" type="text" class="input input-sm w-full" maxlength="5000" :aria-label="`Description for row ${index + 1}`" placeholder="e.g. Laptop computer" />
                </td>
                <td>
                  <input v-model.number="row.quantity" type="number" min="0.01" step="0.01" class="input input-sm w-full tabular-nums" :aria-label="`Quantity for row ${index + 1}`" />
                </td>
                <td>
                  <input v-model.number="row.unit_price" type="number" min="0.01" step="0.01" class="input input-sm w-full tabular-nums" :aria-label="`Unit price for row ${index + 1}`" />
                </td>
                <td class="text-right font-medium tabular-nums">{{ formatMoney(rowTotal(row)) }}</td>
                <td class="text-right">
                  <button type="button" class="btn btn-ghost btn-square btn-sm text-error" :disabled="rows.length === 1" :aria-label="`Remove row ${index + 1}`" @click="removeRow(index)">
                    <Icon name="lucide:trash-2" class="h-4 w-4" />
                  </button>
                </td>
              </tr>
            </tbody>
            <tfoot class="bg-base-200/40">
              <tr>
                <th colspan="2">{{ populatedRows.length }} {{ populatedRows.length === 1 ? 'item' : 'items' }} entered</th>
                <th class="tabular-nums">{{ totalQuantity }}</th>
                <th class="text-right">Batch total</th>
                <th class="text-right tabular-nums">{{ formatMoney(batchTotal) }}</th>
                <th />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <footer class="modal-action m-0 border-t border-base-200 px-6 py-4">
        <button type="button" class="btn" :disabled="submitting" @click="close">Cancel</button>
        <button type="button" class="btn btn-primary" :disabled="submitting" @click="submit">
          <span v-if="submitting" class="loading loading-spinner loading-sm" />
          {{ populatedRows.length ? `Add ${populatedRows.length} ${populatedRows.length === 1 ? 'item' : 'items'}` : 'Add items' }}
        </button>
      </footer>
    </div>
    <form method="dialog" class="modal-backdrop"><button type="button" :disabled="submitting" @click="close">Close</button></form>
  </dialog>
</template>

<script setup>
const props = defineProps({
  remainingQuantity: { type: Number, default: null },
  maxBudget: { type: Number, default: null },
})

const emit = defineEmits(['submit'])
const dialog = ref(null)
const submitting = ref(false)
const errorMessage = ref('')
let nextKey = 1

const blankRow = () => ({ key: nextKey++, description: '', quantity: 1, unit_price: 0 })
const rows = ref([blankRow(), blankRow(), blankRow()])
const rowTotal = row => Number(row.quantity || 0) * Number(row.unit_price || 0)
const populatedRows = computed(() => rows.value.filter(row => row.description.trim() || Number(row.unit_price) > 0))
const totalQuantity = computed(() => populatedRows.value.reduce((sum, row) => sum + Number(row.quantity || 0), 0))
const batchTotal = computed(() => populatedRows.value.reduce((sum, row) => sum + rowTotal(row), 0))

function formatMoney(value) {
  return Number(value || 0).toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function addRow() {
  if (rows.value.length < 100) rows.value.push(blankRow())
}

function removeRow(index) {
  if (rows.value.length > 1) rows.value.splice(index, 1)
}

function open() {
  rows.value = [blankRow(), blankRow(), blankRow()]
  errorMessage.value = ''
  submitting.value = false
  dialog.value?.showModal()
}

function close() {
  if (!submitting.value) dialog.value?.close()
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
    quantity: Number(row.quantity),
    unit_price: Number(row.unit_price),
    sort_order: index,
  })))
}

function setSubmitting(value) {
  submitting.value = value
}

function setError(value) {
  errorMessage.value = value || ''
}

defineExpose({ open, close, setSubmitting, setError })
</script>
