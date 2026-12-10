<template>
  <div>
    <h5 class="text-sm font-semibold">{{ title }}</h5>
    <div class="mt-2 overflow-x-auto rounded-box border border-base-200">
      <table class="table table-sm">
        <thead><tr><th>Section</th><th>Question</th><th>Bidder response</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.uuid">
            <td>{{ [row.group, row.lot, row.product].filter(Boolean).join(' · ') || '—' }}</td>
            <td>{{ row.question }}</td>
            <td>{{ displayResponse(row) }}</td>
          </tr>
          <tr v-if="!rows.length"><td colspan="3" class="py-6 text-center text-base-content/45">No responses recorded.</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  rows: { type: Array, default: () => [] },
})

const displayResponse = row => {
  if (row?.answer !== null && row?.answer !== undefined && row?.answer !== '') return String(row.answer).replaceAll('_', ' ')
  return row?.file ? 'Attachment provided' : 'Not answered'
}
</script>
