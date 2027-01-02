<template>
  <div :class="embedded ? 'h-full min-h-0' : ''">
      <div :class="['flex min-w-0 flex-col bg-base-100', embedded ? 'h-full min-h-0' : 'rounded-xl border border-base-300 shadow-sm']">
        <div v-if="!embedded" class="flex flex-col gap-4 border-b border-base-200 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div class="mb-1 flex items-center gap-2">
              <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon name="lucide:list-plus" class="h-5 w-5" /></span>
              <h1 class="text-xl font-bold">{{ pageTitle }}</h1>
            </div>
          </div>
          <div v-if="rows.length" class="flex w-fit items-center gap-2 rounded-lg bg-base-200 px-3 py-2 text-sm">
            <span class="font-semibold tabular-nums">{{ rows.length }}</span>
            <span class="text-base-content/60">{{ rows.length === 1 ? 'item' : 'items' }} in this draft</span>
          </div>
        </div>

        <div :class="['p-4 sm:p-6', embedded ? 'min-h-0 flex-1 overflow-auto' : '']">
        <section class="flex flex-col gap-4 rounded-xl border border-base-300 bg-base-200/35 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 class="font-semibold">Draft items</h2>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button class="btn btn-primary btn-sm" :disabled="submitting || !ready" @click="openAddItems"><Icon name="lucide:plus" />Add items</button>
            <AnnualprocurementplansItemImport :plan-uuid="planUuid" :exemption-uuid="exemptionUuid" :supplement-uuid="supplementUuid" :disabled="submitting || matching || !ready" @imported="importRows" />
            <button class="btn btn-outline btn-sm" :disabled="submitting" @click="fullscreenOpen ? closeFullscreen() : openFullscreen()"><Icon :name="fullscreenOpen ? 'lucide:minimize-2' : 'lucide:maximize-2'" />{{ fullscreenOpen ? 'Exit full screen' : 'Full screen' }}</button>
            <button class="btn btn-ghost btn-sm text-error hover:bg-error/10" :disabled="submitting || !ready || !unsavedRows.length" title="Delete all items that have not been uploaded" @click="openDeleteAll"><Icon name="lucide:trash-2" />Delete draft</button>
          </div>
        </section>

        <p v-if="notice" class="mb-3 text-sm text-success" role="status">{{ notice }}</p><div v-if="errorMessage" class="alert alert-error mb-3" role="alert">{{ errorMessage }}</div>
        <p v-if="rows.some(row => row._sent)" class="alert mb-3 text-sm">Some rows await upload confirmation. Retry Bulk upload to confirm them safely before editing.</p>

        <div v-if="!rows.length" class="mt-4 grid min-h-72 place-items-center rounded-xl border border-dashed border-base-300 bg-base-200/20 px-6 py-12 text-center">
          <div class="max-w-md">
            <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon name="lucide:rows-3" class="h-6 w-6" /></span>
            <h2 class="mt-4 text-lg font-semibold">Start with your procurement items</h2>
            <p class="mt-2 text-sm leading-6 text-base-content/60">Add blank items for manual entry, or import an existing list. Your work saves automatically in this browser.</p>
            <button class="btn btn-primary btn-sm mt-4" :disabled="!ready" @click="openAddItems"><Icon name="lucide:plus" />Add items</button>
          </div>
        </div>

        <template v-else>
        <Teleport :to="fullscreenGridHost" :disabled="!fullscreenOpen">
        <div :class="fullscreenOpen ? 'flex h-full min-h-0 flex-col' : ''">
          <div class="flex flex-wrap items-center justify-between gap-3" :class="{ 'mt-4': !fullscreenOpen }">
            <div class="flex flex-wrap items-center gap-4 text-sm">
              <label class="flex items-center gap-2">Rows per page
                <select v-model.number="pageSize" class="select select-sm w-20">
                  <option v-for="size in [10, 25, 50, 100]" :key="size" :value="size">{{ size }}</option>
                </select>
              </label>
              <label class="flex cursor-pointer items-center gap-2">
                <input v-model="errorsOnly" type="checkbox" class="checkbox checkbox-primary checkbox-sm" />
                Show errors only
              </label>
              <button type="button" class="badge gap-1.5 px-3 py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2"
                :class="issueCount ? 'badge-warning badge-soft cursor-pointer hover:underline' : 'badge-ghost'"
                :disabled="!issueCount" aria-haspopup="dialog" @click="issuesDialog.showModal()">
                <Icon :name="issueCount ? 'lucide:circle-alert' : 'lucide:circle-check'" />
                {{ issueCount }} {{ issueCount === 1 ? 'row with issues' : 'rows with issues' }}
              </button>
            </div>
            <div v-if="showMatching" class="flex flex-wrap items-center gap-2" aria-label="Filter rows by UNSPSC status">
            <span class="text-sm font-medium">Show:</span>
            <button type="button" :class="['btn btn-sm', rowFilter === 'all' ? 'btn-primary' : 'btn-outline']" @click="rowFilter = 'all'">All {{ rows.length }}</button>
            <button type="button" :class="['btn btn-sm', rowFilter === 'unmatched' ? 'btn-warning' : 'btn-outline']" @click="rowFilter = 'unmatched'"><Icon name="lucide:circle-alert" />Unmatched {{ unclassifiedRows }}</button>
            <button type="button" :class="['btn btn-sm', rowFilter === 'matched' ? 'btn-success' : 'btn-outline']" @click="rowFilter = 'matched'"><Icon name="lucide:circle-check" />Matched {{ matchedRows }}</button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button v-if="exemptionMode && showMatching && unclassifiedRows" class="btn btn-outline btn-sm" :disabled="submitting || matching || !ready" @click="runServerMatching(rows)"><span v-if="matching" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:sparkles" />{{ matching ? 'Matching…' : `Match ${unclassifiedRows} UNSPSC` }}</button>
              <button class="btn btn-primary btn-sm" :disabled="submitting || !ready || !canUpload" @click="openUploadDialog"><Icon name="lucide:cloud-upload" />Upload {{ rows.length }} {{ rows.length === 1 ? 'item' : 'items' }}</button>
            </div>
          </div>
          <div v-if="uploadReadinessMessage" class="alert alert-warning alert-soft mt-3 py-2 text-sm" role="status">
            <Icon name="lucide:info" />
            <span>{{ uploadReadinessMessage }}</span>
          </div>
        <fieldset ref="gridHost" :disabled="submitting" :class="['mt-3 min-h-0 min-w-0 flex-1 overflow-auto rounded-xl border border-base-300', fullscreenOpen ? 'h-full' : 'max-h-[65vh]']">
          <table class="item-grid table table-sm">
            <thead><tr><th>Row</th><th>Item summary *</th><th v-if="!exemptionMode || showMatching">UNSPSC *</th><th>Reference</th><th v-for="column in lookupColumns" :key="column.key">{{ column.label }}</th><th>Scope</th><th v-if="exemptionMode">Exemption grounds *</th><th>Qty</th><th>Unit cost</th><th title="Calculated from the bid notice publication date">Quarter (auto)</th><th>Expense</th><th>Award type</th><th>SPOC</th><th v-for="column in dayColumns" :key="column.key" :title="column.help">{{ column.label }}</th><th v-if="showPrequalificationColumn">Pre-qual.</th><th v-if="showEoiColumns">EOI</th><th v-for="column in flagColumns" :key="column.key">{{ column.label }}</th><th v-for="column in displayedDateColumns" :key="column.key">{{ column.label }}</th><th>Service standard</th><th>Messages</th></tr></thead>
            <tbody><template v-for="row in visibleRows" :key="row.uuid">
              <tr class="align-top" :data-draft-row="rowNumber(row)" :class="{ 'bg-warning/5': issues.get(row.uuid).flagged }"
                  @focusin="editingRow = row.uuid"
                  @focusout="!$event.currentTarget.contains($event.relatedTarget) && (editingRow = null)"
                  @input="delete rowErrors[row.uuid]">
                <td><span class="block mb-2">{{ rowNumber(row) }}</span><button type="button" class="btn btn-error btn-outline btn-xs btn-square" aria-label="Delete row" title="Delete row" :disabled="row._sent || submitting" @click="removeRow(row)"><Icon name="lucide:trash-2" /></button></td>
                <td>
                  <textarea v-model="row.description" :aria-invalid="!!issues.get(row.uuid).errors.description" rows="2" class="textarea w-56" :disabled="row._sent" :aria-label="`Item summary row ${rowNumber(row)}`" maxlength="5000" />
                  <ul class="max-w-56 space-y-1 text-xs text-error">
                    <li v-for="(message, field) in issues.get(row.uuid).errors" :key="field">{{ message }}</li>
                    <li v-if="rowErrors[row.uuid]">{{ rowErrors[row.uuid] }}</li>
                    <li v-for="warning in issues.get(row.uuid).warnings" :key="warning" class="text-base-content">{{ warning.replace(/^Row /, 'Excel row ') }}</li>
                  </ul>
                </td>
                <td v-if="!exemptionMode" class="min-w-36">
                  <input v-model.trim="row.unspsc_code" type="text" inputmode="numeric" pattern="[0-9]{8}" maxlength="8"
                    :aria-label="`UNSPSC code row ${rowNumber(row)}`" placeholder="8 digits" :disabled="row._sent || submitting"
                    class="input w-32 font-mono" :class="{ 'input-error': !validCode(row) }" />
                  <p v-if="!validCode(row)" class="text-xs text-error">Enter 8 digits.</p>
                </td>
                <td v-else-if="showMatching" class="min-w-60"><div class="mb-1 max-w-64 text-xs">{{ row.unspsc_label || 'Select a commodity' }}</div><p v-if="row.imported_object_code && !row.unspsc_id && !row.unspsc_code" class="mb-1 text-xs text-warning">Imported code: {{ row.imported_object_code }}. Find the closest commodity from the catalogue.</p><button class="btn btn-outline btn-xs" :disabled="row._sent" @click="openSearch(row)"><Icon name="lucide:search" />Search UNSPSC</button></td>
                <td><input v-model="row.reference_no" class="input input-sm w-36" :disabled="row._sent" aria-label="Reference" maxlength="100" /></td>
                <td v-for="column in lookupColumns" :key="column.key"><select v-model="row[column.key]" :class="{ 'select-warning': issues.get(row.uuid).warningKeys.includes(column.key) }" class="select select-sm w-44" :disabled="row._sent" :aria-label="column.label"><option :value="null">Select</option><option v-for="option in store[column.list]" :key="option.id" :value="option.id">{{ option.name }}</option></select></td>
                <td class="min-w-56"><select v-model="row.competition_scope" :aria-invalid="!!issues.get(row.uuid).errors.competition_scope" class="select select-sm w-44" :disabled="row._sent" aria-label="Preferred competition scope"><option value="DOMESTIC">Domestic</option><option value="INTERNATIONAL">International</option></select></td>
                <td v-if="exemptionMode" class="min-w-64"><div class="mb-2 flex max-w-64 flex-wrap gap-1"><span v-for="ground in row.grounds || []" :key="ground.exemption_type_id" class="badge badge-outline badge-sm">{{ typeName(ground.exemption_type_id) }}</span><span v-if="!row.grounds?.length" class="text-xs text-warning">No grounds selected</span></div><button type="button" class="btn btn-outline btn-xs" :disabled="row._sent" @click="openGrounds(row)"><Icon name="lucide:tags" />Configure grounds</button></td>
                <td v-for="field in ['quantity', 'unit_cost']" :key="field"><input v-model.number="row[field]" :aria-invalid="!!issues.get(row.uuid).errors[field]" type="number" min="0" step="0.01" class="input input-sm w-28" :disabled="row._sent" :aria-label="field === 'quantity' ? 'Quantity' : 'Unit cost'" /></td>
                <td><span class="badge badge-ghost" :aria-label="`Quarter ${publicationQuarter(row.bid_notice_publication_date) || 'not available'}`">{{ publicationQuarter(row.bid_notice_publication_date) || '—' }}</span></td>
                <td><select v-model="row.expensecategory" class="select select-sm w-28" :disabled="row._sent" aria-label="Expense"><option>MOOE</option><option>CapEx</option></select></td>
                <td>
                  <select v-model="row.award_type" :aria-invalid="!!issues.get(row.uuid).errors.award_type" class="select select-sm w-36" :disabled="row._sent" aria-label="Award type">
                    <option value="AWARD">Award</option>
                    <option value="FRAMEWORK" :disabled="!planningApplicability(row).frameworkAllowed">Framework</option>
                  </select>
                  <p v-if="invalidFrameworkAward(row)" class="mt-1 text-xs text-error">Select Award for Direct Procurement.</p>
                </td>
                <td class="min-w-24 text-center"><input type="checkbox" class="checkbox checkbox-sm" :checked="row.award_type === 'FRAMEWORK' || !!row.spoc" disabled :aria-label="`SPOC row ${rowNumber(row)}`" /><span class="mt-1 block text-xs text-base-content/60">{{ row.award_type === 'FRAMEWORK' || row.spoc ? 'Yes' : 'No' }} (auto)</span></td>
                <td v-for="column in dayColumns" :key="column.key"><input v-model.number="row[column.key]" :aria-invalid="!!issues.get(row.uuid).errors[column.key]" type="number" min="0" :max="column.max" :disabled="row._sent" :aria-label="column.label" class="input input-sm w-36" /></td>
                <td v-if="showPrequalificationColumn" class="min-w-32 text-center"><input v-if="planningApplicability(row).prequalificationAllowed" v-model="row.pre_qualification" type="checkbox" class="checkbox checkbox-sm" :disabled="row._sent" aria-label="Pre-qualification" /></td>
                <td v-if="showEoiColumns" class="min-w-24 text-center"><span v-if="planningApplicability(row).eoiRequired" class="badge badge-success badge-soft badge-sm">Required</span></td>
                <td v-for="column in flagColumns" :key="column.key" class="text-center"><input v-model="row[column.key]" type="checkbox" class="checkbox checkbox-sm" :disabled="row._sent" :aria-label="column.label" /></td>
                <td v-for="column in displayedDateColumns" :key="column.key" class="min-w-44">
                  <template v-if="!column.eoiOnly || row.eoi">
                    <input v-if="column.auto" :value="row[column.key]" :aria-invalid="!!issues.get(row.uuid).errors[column.key]" type="date" readonly :aria-label="column.label" class="input input-sm w-44 bg-base-200" />
                    <input v-else v-model="row[column.key]" :aria-invalid="!!issues.get(row.uuid).errors[column.key]" type="date" :min="column.key === 'bid_notice_publication_date' && row.eoi ? bidNoticeMinimumDate(row.eoi_closing_date, row.spoc, publicHolidays) : undefined" :disabled="row._sent" :aria-label="column.label" class="input input-sm w-44" />
                  </template>
                </td>
                <td><select v-model="row.minimum_service_delivery_standard_id" :class="{ 'select-warning': issues.get(row.uuid).warningKeys.includes('minimum_service_delivery_standard_id') }" class="select select-sm w-72" :disabled="row._sent" aria-label="Minimum service delivery standard"><option :value="null">Not applicable</option><option v-for="standard in serviceDeliveryStandards" :key="standard.id" :value="standard.id">{{ standard.name }}</option></select></td>
                <td class="text-center"><ProcurementItemsCommentButton v-model="row.comments" :item-title="row.description" /></td>
              </tr>
            </template><tr v-if="!visibleRows.length"><td :colspan="16 + dayColumns.length + flagColumns.length + displayedDateColumns.length + Number(showPrequalificationColumn) + Number(showEoiColumns) + Number(!exemptionMode || showMatching) + Number(exemptionMode)" class="empty-grid py-16 text-base-content/50">{{ emptyGridMessage }}</td></tr></tbody>
          </table>
        </fieldset>
        <div class="mt-3 flex items-center justify-between gap-3"><div class="flex items-center gap-2 text-xs text-base-content/60" role="status"><span v-if="ready" class="status status-success status-xs" />{{ catalogueStatus || saveStatus || 'Preparing your draft…' }}</div><div class="flex items-center gap-2"><button class="btn btn-sm" :disabled="page <= 1 || submitting" @click="page--">Previous</button><span class="text-sm">{{ page }} / {{ lastPage }}</span><button class="btn btn-sm" :disabled="page >= lastPage || submitting" @click="page++">Next</button></div></div>
        </div>
        </Teleport>
        </template>
        </div>
      </div>
    <dialog ref="issuesDialog" class="modal" aria-label="Draft issues">
      <div class="modal-box flex max-h-[85vh] w-11/12 max-w-4xl flex-col gap-4 p-5">
        <header class="flex items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold">Draft issues ({{ issueCount }})</h2>
            <p class="text-sm text-base-content/70">Select a row number to go to that item in the draft.</p>
          </div>
          <button type="button" class="btn btn-circle btn-ghost btn-sm" aria-label="Close issues" @click="issuesDialog.close()">
            <Icon name="lucide:x" />
          </button>
        </header>
        <div class="min-h-0 overflow-auto rounded-lg border border-base-300">
          <table class="table table-sm table-pin-rows">
            <thead><tr><th>Row</th><th class="w-1/3">Item summary</th><th>What to fix</th></tr></thead>
            <tbody>
              <tr v-for="entry in issueRows" :key="entry.row.uuid" class="align-top">
                <th scope="row">
                  <button type="button" class="link link-primary font-semibold tabular-nums" :disabled="submitting"
                    :aria-label="`Go to row ${entry.number}`" @click="goToIssue(entry)">{{ entry.number }}</button>
                </th>
                <td class="break-words">{{ entry.row.description || 'No summary' }}</td>
                <td>
                  <ul class="space-y-1">
                    <li v-for="(message, field) in entry.errors" :key="field" class="text-error">{{ message }}</li>
                    <li v-if="rowErrors[entry.row.uuid]" class="text-error">{{ rowErrors[entry.row.uuid] }}</li>
                    <li v-for="warning in entry.warnings" :key="warning">
                      <span class="badge badge-warning badge-soft badge-sm">Warning</span>
                      {{ warning.replace(/^Row /, 'Excel row ') }}
                    </li>
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>

    <dialog ref="fullscreenDialog" class="modal" @cancel.prevent="closeFullscreen" @close="fullscreenOpen = false">
      <div class="modal-box flex h-screen max-h-none w-screen max-w-none flex-col rounded-none p-0">
        <div class="flex shrink-0 items-center justify-between border-b border-base-300 px-4 py-3"><div><h3 class="font-bold">Plan item rows</h3><span class="text-xs text-base-content/60">{{ rows.length }} {{ rows.length === 1 ? 'item' : 'items' }}</span></div><button class="btn btn-circle btn-ghost btn-sm" aria-label="Exit full screen" @click="closeFullscreen"><Icon name="lucide:x" /></button></div>
        <div ref="fullscreenGridHost" class="min-h-0 flex-1 overflow-hidden p-4" />
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
    <dialog ref="addItemsDialog" class="modal" @cancel.prevent="closeAddItems">
      <div class="modal-box max-w-lg">
        <div class="flex items-start justify-between gap-4"><div><h3 class="text-lg font-bold">Add items</h3><p class="mt-1 text-sm text-base-content/60">Create blank rows for manual entry.</p></div><button class="btn btn-circle btn-ghost btn-sm" aria-label="Close add items" @click="closeAddItems"><Icon name="lucide:x" /></button></div>
        <div class="mt-5 rounded-lg border border-base-300 p-4">
          <label class="fieldset py-0"><span class="fieldset-legend pt-0">Number of blank items</span><input v-model.number="rowCount" type="number" min="1" max="5000" class="input w-full" :disabled="submitting" /></label>
          <button class="btn btn-primary btn-block mt-3" :disabled="submitting || !ready" @click="addRows"><Icon name="lucide:plus" />Add blank items</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
    <dialog ref="uploadDialog" class="modal" @cancel="submitting ? $event.preventDefault() : closeUploadDialog()">
      <div class="modal-box max-w-lg">
        <div class="flex items-start gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon name="lucide:cloud-upload" class="h-5 w-5" /></span><div><h3 class="text-lg font-bold">Upload items to {{ targetLabel }}?</h3><p class="mt-1 text-sm text-base-content/60">{{ rows.length }} {{ rows.length === 1 ? 'item has' : 'items have' }} completed details.</p></div></div>
        <div class="mt-4 rounded-lg bg-base-200/60 p-3 text-sm">{{ uploadNote }}</div>
        <p v-if="errorMessage" class="mt-3 text-sm text-error" role="alert">{{ errorMessage }}</p>
        <div class="modal-action"><button class="btn" :disabled="submitting" @click="closeUploadDialog">Cancel</button><button class="btn btn-primary" :disabled="submitting" @click="upload"><span v-if="submitting" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:cloud-upload" />{{ submitting ? 'Uploading…' : 'Confirm upload' }}</button></div>
      </div>
      <form method="dialog" class="modal-backdrop"><button :disabled="submitting">close</button></form>
    </dialog>
    <dialog ref="deleteAllDialog" class="modal" @cancel.prevent="closeDeleteAll">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Delete all unsaved items?</h3>
        <p class="py-4">This will remove {{ unsavedRows.length }} {{ unsavedRows.length === 1 ? 'item' : 'items' }} from this browser draft. Items already sent for upload confirmation will be kept.</p>
        <div class="modal-action">
          <button class="btn" @click="closeDeleteAll">Cancel</button>
          <button class="btn btn-error" @click="deleteAllUnsaved"><Icon name="lucide:trash-2" />Delete all items</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
    <dialog ref="searchDialog" class="modal" @cancel.prevent="closeSearch">
      <div class="modal-box max-w-3xl"><div class="flex items-center justify-between"><h3 class="text-lg font-bold">Search UNSPSC catalogue</h3><button class="btn btn-circle btn-ghost btn-sm" aria-label="Close search" @click="closeSearch"><Icon name="lucide:x" /></button></div>
        <form class="my-3 flex gap-2" @submit.prevent="search(1)"><input v-model="query" class="input w-full" placeholder="Search by description or code" aria-label="UNSPSC description or code" maxlength="1000" /><button class="btn btn-primary" :disabled="searching">Search</button></form>
        <p v-if="searchError" class="text-sm text-error">{{ searchError }}</p><p v-if="searching" class="py-4">Searching…</p><div v-else class="max-h-96 overflow-auto"><button v-for="hit in hits" :key="hit.id" class="flex w-full gap-4 border-b border-base-200 p-3 text-left hover:bg-base-200" @click="choose(hit)"><span class="font-mono font-semibold">{{ hit.code }}</span><span>{{ hit.name }}</span></button><p v-if="searched && !hits.length" class="py-5 text-base-content/60">No matches. Try fewer words or the commodity name.</p></div>
        <div class="mt-3 flex justify-end gap-2"><button class="btn btn-sm" :disabled="searching || searchPage <= 1" @click="search(searchPage - 1)">Previous</button><span class="p-2 text-sm">{{ searchPage }} / {{ searchLastPage }}</span><button class="btn btn-sm" :disabled="searching || searchPage >= searchLastPage" @click="search(searchPage + 1)">Next</button></div>
      </div>
    </dialog>
    <dialog ref="groundDialog" class="modal"><div class="modal-box max-h-[90vh] w-11/12 max-w-6xl"><div class="flex items-center justify-between gap-4"><div><h3 class="text-xl font-bold">Configure exemption grounds</h3><p class="mt-1 text-sm text-base-content/60">Select every exemption that applies and provide a separate justification.</p></div><button class="btn btn-circle btn-ghost btn-sm shrink-0" @click="closeGrounds"><Icon name="lucide:x" /></button></div><div class="mt-5 max-h-[68vh] space-y-3 overflow-y-auto pr-2"><article v-for="type in exemptionTypes" :key="type.id" class="rounded-box border p-4" :class="selectedGround(type.id) ? 'border-primary bg-primary/5' : 'border-base-200'"><label class="flex cursor-pointer items-start gap-4"><input type="checkbox" class="checkbox checkbox-primary mt-0.5" :checked="!!selectedGround(type.id)" @change="toggleGround(type, $event.target.checked)" /><span class="min-w-0 flex-1"><span class="font-semibold">{{ type.name }}</span><span v-if="type.description" class="mt-1 block max-w-3xl text-sm leading-6 text-base-content/60">{{ type.description }}</span></span></label><div v-if="selectedGround(type.id)" class="mt-4 space-y-4 border-t border-base-200 pt-4"><label class="fieldset"><span class="fieldset-legend">Justification</span><textarea v-model.trim="selectedGround(type.id).justification" class="textarea w-full" rows="4" required /></label><label v-for="field in fieldsFor(type)" :key="field.key" class="fieldset"><span class="fieldset-legend">{{ field.label || readable(field.key) }}</span><textarea v-if="field.type === 'textarea'" v-model.trim="selectedGround(type.id).requested_terms[field.key]" class="textarea w-full" rows="3" :required="!!field.required" /><span v-else-if="field.type === 'boolean'" class="flex items-center gap-2"><input v-model="selectedGround(type.id).requested_terms[field.key]" type="checkbox" class="checkbox" /> Yes</span><input v-else v-model="selectedGround(type.id).requested_terms[field.key]" :type="inputType(field.type)" class="input w-full" :min="field.minimum ?? (field.type === 'number' ? 0 : undefined)" :required="!!field.required" /></label></div></article></div><p v-if="groundError" class="mt-3 text-sm text-error">{{ groundError }}</p><div class="modal-action"><button class="btn btn-primary" @click="saveGrounds">Done</button></div></div><form method="dialog" class="modal-backdrop"><button>close</button></form></dialog>
  </div>
</template>

<script setup>
import { bidNoticeMinimumDate, eoiClosingDate, exemptionGridDraftKey, exemptionGridPayload, gridDraftKey, supplementGridDraftKey, newExemptionGridRow, newGridRow, loadGridDraft, publicationQuarter, saveGridDraft, uploadGridRows } from '../../utils/planItemGrid';
const props = defineProps({
  planUuid: { type: String, required: true },
  exemptionUuid: { type: String, default: null },
  supplementUuid: { type: String, default: null },
  embedded: { type: Boolean, default: false },
});
const emit = defineEmits(['uploaded']);
const store = useAnnualprocurementplanStore(), exemptionStore = useExemptionStore(), identity = useSanctumUser(), client = usePeClient();
const exemptionMode = computed(() => Boolean(props.exemptionUuid));
const supplementMode = computed(() => Boolean(props.supplementUuid));
const pageTitle = computed(() => exemptionMode.value ? 'Add exemption items' : (supplementMode.value ? 'Add supplement items' : 'Add plan items'));
const targetLabel = computed(() => exemptionMode.value ? 'exemption application' : (supplementMode.value ? 'supplement' : 'plan'));
const uploadNote = computed(() => supplementMode.value
  ? 'Supplement items will be added to the APP after the supplement is authorized.'
  : 'Uploaded items remain subject to the normal catalogue and reviewer checks before submission.');
const currentUserId = computed(() => identity.value?.data?.user?.id ?? identity.value?.user?.id ?? identity.value?.id ?? null);
const searchDialog = ref(null), deleteAllDialog = ref(null), addItemsDialog = ref(null), uploadDialog = ref(null), fullscreenDialog = ref(null), fullscreenGridHost = ref(null), fullscreenOpen = ref(false), rows = ref([]), rowCount = ref(10), page = ref(1), rowFilter = ref('all');
const planningRules = ref({ prequalification: { method_codes: ['CMB'] }, eoi: { amount: 50000, currency_code: 'USD', procurement_group_code: 'CONSULTANCY', procurement_method_code: 'RFP' } });
const publicHolidays = ref([]);
const serviceDeliveryStandards = ref([]);
const ready = ref(false), submitting = ref(false), matching = ref(false), errorMessage = ref(''), notice = ref(''), saveStatus = ref(''), catalogueStatus = ref(''), rowErrors = ref({});
const exemptionTypes = ref([]), groundDialog = ref(null), groundError = ref('');
let groundRow = null;
const pageSize = ref(25);
const errorsOnly = ref(false);
const editingRow = ref(null);
const validCode = row => /^[0-9]{8}$/.test(row.unspsc_code);
const unclassifiedRows = computed(() => rows.value.filter(row => !row.unspsc_id).length);
const matchedRows = computed(() => rows.value.length - unclassifiedRows.value);

function detailErrors(row) {
  const errors = {};
  if (!row.description?.trim()) errors.description = 'Enter an item summary.';
  if (!exemptionMode.value && !validCode(row)) errors.unspsc_code = 'Enter an eight-digit UNSPSC code.';
  if (!['DOMESTIC', 'INTERNATIONAL'].includes(row.competition_scope)) errors.competition_scope = 'Select domestic or international scope.';
  if (invalidFrameworkAward(row)) errors.award_type = 'Select Award for Direct Procurement.';
  const days = row.lead_time_days;
  if (days === '' || days == null || !Number.isInteger(Number(days)) || Number(days) < 0) {
    errors.lead_time_days = 'Enter delivery days as a whole number of zero or more.';
  }
  for (const [key, label] of [['quantity', 'quantity'], ['unit_cost', 'unit cost']]) {
    const value = row[key];
    if (value === '' || value == null || !Number.isFinite(Number(value)) || Number(value) < 0) errors[key] = `Enter a ${label} of zero or more.`;
  }
  if (row.eoi) {
    if (!row.eoi_publication_date || !row.eoi_closing_date) errors.eoi_publication_date = 'Enter the EOI publication date to calculate closing.';
    if (!row.bid_notice_publication_date) errors.bid_notice_publication_date = 'Enter the bid notice publication date.';
    else if (row.eoi_closing_date) {
      const minimum = bidNoticeMinimumDate(row.eoi_closing_date, row.spoc, publicHolidays.value);
      if (row.bid_notice_publication_date < minimum) errors.bid_notice_publication_date = `Choose a bid notice date on or after ${minimum}.`;
    }
  }
  if (exemptionMode.value) {
    const message = groundsValidationError(row);
    if (message) errors.grounds = message;
  }
  return errors;
}

// Existing drafts store the importer's warning text without field identifiers.
const warningFields = {
  'procurement method': 'procurementmethod_id',
  'procurement group': 'procurementgroup_id',
  'source of funds': 'sourceoffunds_id',
  'unit of measure': 'unitofmeasure_id',
  'minimum service delivery standard': 'minimum_service_delivery_standard_id',
  'competition scope': 'competition_scope',
  'expected delivery': 'lead_time_days',
};
function remainingWarnings(row, warningKeys) {
  return (row.import_warnings || []).filter(message => {
    const text = message.replace(/^Row \d+: /, '');
    const field = Object.entries(warningFields).find(([label]) => text.startsWith(label + ' '))?.[1];
    if (!field) return true;
    if (row[field] != null && row[field] !== '') return false;
    warningKeys.push(field);
    return true;
  });
}
const issues = computed(() => new Map(rows.value.map(row => {
  const errors = detailErrors(row);
  const warningKeys = [];
  const warnings = remainingWarnings(row, warningKeys);
  const incomplete = Object.keys(errors).length > 0;
  if (exemptionMode.value && !row.unspsc_id) errors.unspsc_id = 'Select a UNSPSC commodity.';
  const flagged = incomplete || !!errors.unspsc_id || !!warnings.length || !!rowErrors.value[row.uuid];
  return [row.uuid, { errors, warnings, warningKeys, incomplete, flagged }];
})));
const detailIncompleteRows = computed(() => rows.value.filter(row => issues.value.get(row.uuid).incomplete).length);
const showMatching = computed(() => exemptionMode.value && !detailIncompleteRows.value);
const canUpload = computed(() => rows.value.length > 0 && !detailIncompleteRows.value && (!exemptionMode.value || !unclassifiedRows.value));
const uploadReadinessMessage = computed(() => {
  const count = detailIncompleteRows.value;
  if (count) return `${count} ${count === 1 ? 'row needs' : 'rows need'} corrections before upload.${errorsOnly.value ? ' Review the highlighted fields and any import warnings below.' : ' Select “Show errors only” to review the highlighted fields.'}`;
  if (exemptionMode.value && unclassifiedRows.value) return 'Assign a UNSPSC commodity to every item before uploading.';
  return '';
});
const matchingRows = computed(() => rows.value.filter(row => !showMatching.value || rowFilter.value === 'all' || (rowFilter.value === 'unmatched' ? !row.unspsc_id : Boolean(row.unspsc_id))));
const issuesDialog = ref(null);
const gridHost = ref(null);
const issueRows = computed(() => rows.value.flatMap((row, index) => {
  const issue = issues.value.get(row.uuid);
  return issue.flagged ? [{ row, number: index + 1, ...issue }] : [];
}));
const issueCount = computed(() => issueRows.value.length);

async function goToIssue(entry) {
  issuesDialog.value.close();
  if (!filteredRows.value.includes(entry.row)) rowFilter.value = 'all';
  const index = filteredRows.value.indexOf(entry.row);
  if (index < 0) return;
  page.value = Math.floor(index / pageSize.value) + 1;
  await nextTick();
  const tr = gridHost.value?.querySelector(`[data-draft-row="${entry.number}"]`);
  const target = tr?.querySelector('[aria-invalid="true"], .input-error, .select-warning') || tr?.querySelector('textarea');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'center', inline: 'nearest' });
}
// Keep the active input mounted until focus leaves the row, even after the first valid keystroke.
const filteredRows = computed(() => errorsOnly.value
  ? matchingRows.value.filter(row => issues.value.get(row.uuid).flagged || editingRow.value === row.uuid)
  : matchingRows.value);
const visibleRows = computed(() => filteredRows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));
const lastPage = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / pageSize.value)));
const unsavedRows = computed(() => rows.value.filter(row => !row._sent));
const emptyGridMessage = computed(() => {
  if (!rows.value.length) return 'Choose how many rows you need and click Add rows.';
  if (errorsOnly.value) return 'No errors or warnings in these rows.';
  if (rowFilter.value === 'unmatched') return 'Every draft row has a UNSPSC match.';
  if (rowFilter.value === 'matched') return 'No draft rows have a UNSPSC match yet.';
  return 'No rows to display.';
});
watch([rowFilter, pageSize, errorsOnly], () => { page.value = 1; editingRow.value = null; }, { flush: 'sync' });
watch(lastPage, last => { page.value = Math.min(page.value, last); });
const lookupColumns = [
  { key: 'procurementmethod_id', list: 'procurementmethods', label: 'Method' }, { key: 'procurementgroup_id', list: 'procurementgroups', label: 'Group' },
  { key: 'sourceoffunds_id', list: 'sourceoffunds', label: 'Source of funds' }, { key: 'unitofmeasure_id', list: 'unitofmeasures', label: 'Unit' },
];
const dayColumns = [
  { key: 'estimated_contract_negotiation_days', label: 'Negotiation days', help: 'Estimated contract negotiation days', max: 365 },
  { key: 'lead_time_days', label: 'Delivery days', help: 'Expected delivery or completion time in days', max: 5000 },
];
const flagColumns = [
  { key: 'sustainable_procurement', label: 'Sustainable' },
  { key: 'affirmative_procurement', label: 'Affirmative' },
];
const lookupById = (items, id) => items.find(item => Number(item.id) === Number(id));
function planningApplicability(row) {
  const methodCode = String(lookupById(store.procurementmethods, row.procurementmethod_id)?.code || '').trim().toUpperCase();
  const groupCode = String(lookupById(store.procurementgroups, row.procurementgroup_id)?.code || '').toUpperCase();
  const prequalificationAllowed = (planningRules.value.prequalification?.method_codes || ['CMB']).includes(methodCode);
  const eoiRule = planningRules.value.eoi || {};
  const eoiApplicable = groupCode === String(eoiRule.procurement_group_code || 'CONSULTANCY').toUpperCase()
    && methodCode === String(eoiRule.procurement_method_code || 'RFP').toUpperCase();
  const estimatedValue = Number(row.quantity || 0) * Number(row.unit_cost || 0);
  const eoiRequired = eoiApplicable && estimatedValue >= Number(eoiRule.amount || 50000);
  return {
    frameworkAllowed: methodCode !== 'DP',
    prequalificationAllowed,
    eoiRequired,
    eoiLabel: eoiRequired ? 'Required automatically' : (eoiApplicable ? `Not required below ${eoiRule.currency_code || 'USD'} ${Number(eoiRule.amount || 50000).toLocaleString()}` : 'Not applicable'),
  };
}
const invalidFrameworkAward = row => row.award_type === 'FRAMEWORK' && !planningApplicability(row).frameworkAllowed;
const showPrequalificationColumn = computed(() => rows.value.some(row => planningApplicability(row).prequalificationAllowed));
const showEoiColumns = computed(() => rows.value.some(row => planningApplicability(row).eoiRequired));
const displayedDateColumns = computed(() => dateColumns.filter(column => !column.eoiOnly || showEoiColumns.value));
function reconcilePlanningApplicability(row) {
  const applicability = planningApplicability(row);
  if (row.award_type === 'FRAMEWORK') {
    row.spoc = true;
    row._spocForcedByFramework = true;
  } else if (row._spocForcedByFramework) {
    row.spoc = false;
    delete row._spocForcedByFramework;
  }
  if (!applicability.prequalificationAllowed && row.pre_qualification) row.pre_qualification = false;
  if (row.eoi !== applicability.eoiRequired) row.eoi = applicability.eoiRequired;
  if (!applicability.eoiRequired) {
    if (row.eoi_publication_date) row.eoi_publication_date = '';
    if (row.eoi_closing_date) row.eoi_closing_date = '';
  } else {
    row.eoi_closing_date = eoiClosingDate(row.eoi_publication_date, publicHolidays.value) || '';
  }
}
const dateColumns = [
  { key: 'eoi_publication_date', label: 'EOI publication date', eoiOnly: true },
  { key: 'eoi_closing_date', label: 'EOI closing date', eoiOnly: true, auto: true },
  { key: 'bid_notice_publication_date', label: 'Bid notice publication date' },
];
const fallbackTermFields = {
  SHORT_BIDDING_PERIOD: [{ key: 'normal_advertising_days', label: 'Normal advertising days', type: 'number', required: false }, { key: 'requested_advertising_days', label: 'Requested advertising days', type: 'number', required: true, minimum: 1 }],
  UNREGISTERED_SINGLE_BIDDER: [{ key: 'legal_name', label: 'Legal name', type: 'text', required: true }, { key: 'country', label: 'Country', type: 'text', required: true }, { key: 'contact_name', label: 'Contact name', type: 'text', required: true }, { key: 'contact_email', label: 'Contact email', type: 'email', required: true }],
};
const readable = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, char => char.toUpperCase());
const inputType = type => ({ number: 'number', email: 'email', date: 'date' }[type] || 'text');
const fieldsFor = type => type.terms_schema?.length ? type.terms_schema : (fallbackTermFields[type.behavior_handler] || []);
const typeName = id => exemptionTypes.value.find(type => Number(type.id) === Number(id))?.name || 'Exemption';
const selectedGround = id => groundRow?.grounds?.find(ground => Number(ground.exemption_type_id) === Number(id));
function openGrounds(row) { groundRow = row; groundError.value = ''; groundDialog.value.showModal(); }
function closeGrounds() { groundDialog.value.close(); groundRow = null; }
function toggleGround(type, selected) {
  if (!groundRow) return;
  groundError.value = '';
  if (selected && !selectedGround(type.id)) groundRow.grounds.push({ exemption_type_id: type.id, justification: '', requested_terms: Object.fromEntries(fieldsFor(type).map(field => [field.key, field.type === 'boolean' ? false : ''])) });
  else if (!selected) groundRow.grounds = groundRow.grounds.filter(ground => Number(ground.exemption_type_id) !== Number(type.id));
}
function saveGrounds() {
  if (!groundRow?.grounds?.length) { groundError.value = 'Select at least one exemption ground.'; return; }
  if (groundRow.grounds.some(ground => !ground.justification?.trim())) { groundError.value = 'Enter a justification for every selected ground.'; return; }
  saveDraft(); closeGrounds();
}
function groundsValidationError(row) {
  if (!row.grounds?.length) return 'Select and justify at least one exemption ground.';
  for (const ground of row.grounds) {
    if (!ground.justification?.trim()) return 'Enter a justification for every selected exemption ground.';
    const type = exemptionTypes.value.find(option => Number(option.id) === Number(ground.exemption_type_id));
    for (const field of fieldsFor(type || {})) {
      const value = ground.requested_terms?.[field.key];
      if (field.required && (value === null || value === undefined || value === '')) return `Complete ${field.label || readable(field.key)} for ${type?.name || 'the selected ground'}.`;
      if (field.type === 'number' && value !== '' && value != null && (!Number.isFinite(Number(value)) || (field.minimum != null && Number(value) < Number(field.minimum)))) return `Enter a valid ${field.label || readable(field.key)} for ${type?.name || 'the selected ground'}.`;
    }
  }
  return null;
}
let draftKey = null, saveTimer = null;
function persist() {
  if (!ready.value || !draftKey) throw new Error('The local draft is not ready.');
  saveGridDraft(window.localStorage, draftKey, rows.value); saveStatus.value = 'Saved locally';
}
function saveDraft() {
  clearTimeout(saveTimer);
  try { persist(); return true; } catch (error) { saveStatus.value = 'Not saved'; errorMessage.value = `Could not save locally: ${error.message}`; return false; }
}
watch(rows, () => {
  rows.value.forEach(reconcilePlanningApplicability);
  if (ready.value) { saveStatus.value = 'Saving…'; clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 300); }
}, { deep: true });
async function initializeDraft() {
  errorMessage.value = ''; notice.value = ''; ready.value = false;
  try {
    if (!currentUserId.value) throw new Error('Sign in before preparing a draft.');
    draftKey = exemptionMode.value
      ? exemptionGridDraftKey(currentUserId.value, props.exemptionUuid)
      : (supplementMode.value ? supplementGridDraftKey(currentUserId.value, props.supplementUuid) : gridDraftKey(currentUserId.value, props.planUuid));
    rows.value = loadGridDraft(window.localStorage, draftKey).map(row => ({ ...newGridRow(row.uuid), ...row, unspsc_code: row.unspsc_code || row.unspsc_label?.match(/^\d{8}\b/)?.[0] || '', minimum_service_delivery_standard_id: row.minimum_service_delivery_standard_id ?? null, comments: row.comments ?? '', grounds: exemptionMode.value ? (row.grounds || []) : undefined, unspsc_confirmed: Boolean(row.unspsc_id) }));
    page.value = 1; rowErrors.value = {}; ready.value = true; saveStatus.value = rows.value.length ? 'Local draft restored' : 'No local draft yet';
    await store.fetchItemLookups();
    const [rulesResponse, standardsResponse, holidaysResponse] = await Promise.all([
      client('/api/v1/annual-procurement-plans/items/planning-rules'),
      client('/api/v1/minimum-service-delivery-standards/list'),
      client('/api/v1/public-holidays/list'),
    ]);
    planningRules.value = rulesResponse?.data ?? planningRules.value;
    serviceDeliveryStandards.value = standardsResponse?.data ?? standardsResponse ?? [];
    const holidays = holidaysResponse?.data ?? holidaysResponse;
    publicHolidays.value = Array.isArray(holidays) ? holidays : [];
    rows.value.forEach(reconcilePlanningApplicability);
    if (exemptionMode.value) {
      const response = await client('/api/v1/exemption-types/list');
      exemptionTypes.value = response?.data ?? response ?? [];
    }
  } catch (error) { errorMessage.value = error.message; }
}
function addRows() {
  if (!Number.isInteger(rowCount.value) || rowCount.value < 1 || rows.value.length + rowCount.value > 5000) { errorMessage.value = 'Choose a whole number of rows; a draft can hold up to 5,000 rows.'; return; }
  errorMessage.value = ''; rows.value.push(...Array.from({ length: rowCount.value }, () => exemptionMode.value ? newExemptionGridRow(crypto.randomUUID()) : newGridRow(crypto.randomUUID()))); saveDraft(); closeAddItems();
}
function rowNumber(row) { return rows.value.indexOf(row) + 1; }
async function importRows(importedRows, warnings = []) {
  if (!ready.value || !Array.isArray(importedRows) || importedRows.length === 0) return;
  if (rows.value.length + importedRows.length > 5000) {
    errorMessage.value = `The local draft can hold 5,000 rows. Remove rows before importing these ${importedRows.length} items.`;
    return;
  }
  const firstImportedIndex = rows.value.length;
  const prepared = importedRows.map(imported => ({
    ...(exemptionMode.value ? newExemptionGridRow(imported.uuid || crypto.randomUUID()) : newGridRow(imported.uuid || crypto.randomUUID())),
    ...imported,
    uuid: imported.uuid || crypto.randomUUID(),
    unspsc_id: null,
    unspsc_label: imported.unspsc_code || '',
    imported_object_code: imported.unspsc_code || imported.imported_object_code || '',
    _sent: false,
  }));
  rows.value.push(...prepared);
  errorsOnly.value = false; rowFilter.value = 'all';
  page.value = Math.floor(firstImportedIndex / pageSize.value) + 1;
  errorMessage.value = '';
  notice.value = `${prepared.length} rows loaded into this browser. ${exemptionMode.value ? 'Assign a UNSPSC commodity to every row before bulk upload.' : 'Review the UNSPSC codes before uploading.'}${warnings.length ? ` ${warnings.length} lookup warning(s) need review.` : ''}`;
  saveDraft();
}
function unspscEndpoint(action) {
  return `/api/v1/exemptions/${props.exemptionUuid}/items/${action}`;
}
async function runServerMatching(targetRows) {
  const candidates = targetRows.filter(row => !row.unspsc_id);
  if (!candidates.length || matching.value) return;
  matching.value = true; errorMessage.value = ''; catalogueStatus.value = `Matching 0 / ${candidates.length} against the cached UNSPSC catalogue…`;
  try {
    let matched = 0;
    for (let offset = 0; offset < candidates.length; offset += 100) {
      const batch = candidates.slice(offset, offset + 100);
      const response = await client(unspscEndpoint('unspsc-match'), {
        method: 'POST',
        body: { items: batch.map(row => ({ uuid: row.uuid, description: row.description, imported_object_code: row.imported_object_code || null })) },
      });
      const suggestions = new Map((response.data || []).map(result => [result.uuid, result.candidates?.[0] || null]));
      batch.forEach(row => {
        const best = suggestions.get(row.uuid);
        if (!best) return;
        row.unspsc_id = best.id;
        row.unspsc_label = `${best.code} · ${best.name}`;
        row.unspsc_confirmed = true;
        row.unspsc_match_source = row.imported_object_code ? 'imported-code' : 'server-description';
        matched++;
      });
      catalogueStatus.value = `Matching ${Math.min(offset + batch.length, candidates.length).toLocaleString()} / ${candidates.length.toLocaleString()} against the cached UNSPSC catalogue…`;
      saveDraft();
    }
    catalogueStatus.value = 'UNSPSC matching uses the server cache; no catalogue was downloaded.';
    const remaining = rows.value.filter(row => !row.unspsc_id).length;
    notice.value = `${matched} row(s) assigned the best UNSPSC match.${remaining ? ` ${remaining} unmatched row(s) are shown below.` : ' Every row now has a match.'}`;
    if (remaining) rowFilter.value = 'unmatched';
    saveDraft();
  } catch (error) {
    catalogueStatus.value = '';
    errorMessage.value = error.data?.message || error.message || 'Could not match the items against the UNSPSC catalogue.';
  } finally { matching.value = false; }
}
function removeRow(row) { if (!row._sent && !submitting.value) { rows.value.splice(rows.value.indexOf(row), 1); page.value = Math.min(page.value, lastPage.value); saveDraft(); } }
async function openFullscreen() { fullscreenOpen.value = true; await nextTick(); fullscreenDialog.value?.showModal(); }
function closeFullscreen() { fullscreenDialog.value?.close(); fullscreenOpen.value = false; }
function openAddItems() { if (ready.value && !submitting.value) addItemsDialog.value?.showModal(); }
function closeAddItems() { addItemsDialog.value?.close(); }
function openUploadDialog() { if (canUpload.value && !submitting.value) { errorMessage.value = ''; uploadDialog.value?.showModal(); } }
function closeUploadDialog() { if (!submitting.value) uploadDialog.value?.close(); }
function openDeleteAll() { if (unsavedRows.value.length && !submitting.value) deleteAllDialog.value.showModal(); }
function closeDeleteAll() { deleteAllDialog.value?.close(); }
function deleteAllUnsaved() {
  if (submitting.value) return;
  const deleted = unsavedRows.value.length;
  rows.value = rows.value.filter(row => row._sent);
  rowErrors.value = {};
  rowFilter.value = 'all';
  page.value = 1;
  closeDeleteAll();
  saveDraft();
  notice.value = `${deleted} unsaved draft ${deleted === 1 ? 'item' : 'items'} deleted.`;
}
async function upload() {
  if (submitting.value || !rows.value.length) return;
  rowErrors.value = {}; errorMessage.value = ''; notice.value = '';
  if (!canUpload.value) {
    rowFilter.value = 'all';
    errorsOnly.value = true;
    page.value = 1;
    errorMessage.value = 'Correct the highlighted rows before uploading.';
    return;
  }
  if (!saveDraft()) return;
  submitting.value = true; const total = rows.value.length; const uploadPlan = props.planUuid;
  try {
    const send = exemptionMode.value
      ? async items => {
          const uploaded_uuids = [];
          for (let offset = 0; offset < items.length; offset += 5) {
            const group = items.slice(offset, offset + 5);
            await Promise.all(group.map(item => client(`/api/v1/exemptions/${props.exemptionUuid}/items`, { method: 'POST', body: item }).then(() => uploaded_uuids.push(item.uuid))));
          }
          return { data: { uploaded_uuids } };
        }
      : supplementMode.value
        ? items => client(`/api/v1/annual-procurement-plans/${uploadPlan}/supplements/${props.supplementUuid}/items/grid`, { method: 'POST', body: { items } })
        : items => client(`/api/v1/annual-procurement-plans/${uploadPlan}/items/grid`, { method: 'POST', body: { items } });
    await uploadGridRows(rows.value, send, uploaded => { persist(); if (uploaded) notice.value = `${uploaded} of ${total} rows uploaded.`; }, exemptionMode.value ? exemptionGridPayload : undefined);
    notice.value = `${total} rows uploaded. Your local draft is now empty.`; page.value = 1;
    uploadDialog.value?.close();
    emit('uploaded', total);
  } catch (error) {
    errorMessage.value = error.data?.message || error.message || 'Upload interrupted. Retry to continue with your saved rows.';
    for (const [path, messages] of Object.entries(error.data?.errors || {})) {
      const index = Number(path.split('.')[1]);
      if (!rows.value[index]) continue;
      const uuid = rows.value[index].uuid;
      rowErrors.value[uuid] = [rowErrors.value[uuid], ...messages].filter(Boolean).join(' ');
    }
    if (Object.keys(rowErrors.value).length) {
      rowFilter.value = 'all';
      errorsOnly.value = true;
    }
    page.value = 1;
  } finally {
    submitting.value = false;
    if (exemptionMode.value) await exemptionStore.fetchOne(props.exemptionUuid);
    else if (supplementMode.value) await store.fetchSupplement(uploadPlan, props.supplementUuid);
    else { store.analysisReport = null; if (props.planUuid === uploadPlan) await Promise.all([store.fetchPlan(uploadPlan), store.fetchPlanItems(uploadPlan, { page: 1 })]); }
  }
}
const query = ref(''), hits = ref([]), searchError = ref(''), searching = ref(false), searched = ref(false), searchPage = ref(1), searchLastPage = ref(1);
let searchRow = null, searchGeneration = 0;
function closeSearch() { searchGeneration++; searching.value = false; searchDialog.value.close(); }
async function openSearch(row) {
  searchGeneration++; searching.value = false; searchRow = row; query.value = (row.imported_object_code || row.description).slice(0, 1000); hits.value = []; searched.value = false; searchError.value = '';
  searchPage.value = 1; searchLastPage.value = 1; searchDialog.value.showModal(); if (query.value.trim().length >= 2) await search(1);
}
async function search(targetPage) {
  if (query.value.trim().length < 2) { searchError.value = 'Enter at least two characters.'; return; }
  const generation = ++searchGeneration; searching.value = true; searchError.value = ''; hits.value = [];
  try {
    const params = new URLSearchParams({ q: query.value.trim(), page: String(targetPage) });
    const result = await client(`${unspscEndpoint('unspsc-search')}?${params.toString()}`);
    if (generation !== searchGeneration) return;
    hits.value = result.data.data; searchPage.value = result.data.current_page; searchLastPage.value = result.data.last_page; searched.value = true;
  } catch (error) { if (generation === searchGeneration) searchError.value = error.data?.message || 'Search failed. Try again.'; }
  finally { if (generation === searchGeneration) searching.value = false; }
}
function choose(hit) { if (searchRow && !searchRow._sent) { searchRow.unspsc_id = hit.id; searchRow.unspsc_label = `${hit.code} · ${hit.name}`; searchRow.unspsc_confirmed = true; searchRow.unspsc_match_source = 'manual'; closeSearch(); saveDraft(); } }
function saveBeforeLeave() { if (ready.value) saveDraft(); }
onBeforeRouteLeave(() => !submitting.value && (!ready.value || saveDraft()));
onMounted(() => { window.addEventListener('beforeunload', saveBeforeLeave); initializeDraft(); });
onBeforeUnmount(() => { clearTimeout(saveTimer); searchGeneration++; saveBeforeLeave(); window.removeEventListener('beforeunload', saveBeforeLeave); });
watch(() => [props.planUuid, props.exemptionUuid, props.supplementUuid, currentUserId.value], () => { clearTimeout(saveTimer); saveBeforeLeave(); ready.value = false; rows.value = []; draftKey = null; closeFullscreen(); addItemsDialog.value?.close(); uploadDialog.value?.close(); searchDialog.value?.close(); groundDialog.value?.close(); deleteAllDialog.value?.close(); searchGeneration++; initializeDraft(); });
</script>

<style scoped>
.item-grid {
  width: max-content;
  border-collapse: separate;
  border-spacing: 0;
}

.item-grid [aria-invalid="true"] {
  border-color: var(--color-error);
  background-color: color-mix(in srgb, var(--color-error) 5%, var(--color-base-100));
}

.item-grid th {
  position: sticky;
  top: 0;
  z-index: 2;
  max-width: 12rem;
  white-space: normal;
  background: var(--color-base-200);
}

</style>
