<template>
  <div class="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
    <div class="breadcrumbs mb-4 text-sm text-base-content/60"><ul><li><NuxtLink to="/exemptions">Exemptions</NuxtLink></li><li>{{ exemption?.title || 'Application' }}</li></ul></div>
    <div v-if="exemption" class="space-y-5">
      <section class="overflow-hidden rounded-box border border-base-300 bg-base-100">
        <div class="h-1 bg-primary" />
        <div class="flex flex-col gap-6 px-5 py-6 sm:px-7 lg:flex-row lg:items-start lg:justify-between">
          <div class="min-w-0 max-w-4xl">
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ exemption.title }}</h1>
              <span class="badge" :class="statusBadge">{{ statusLabel }}</span>
            </div>
            <p v-if="exemption.notes" class="mt-3 max-w-3xl text-sm leading-6 text-base-content/65">{{ Array.isArray(exemption.notes) ? exemption.notes.join(' · ') : exemption.notes }}</p>
            <div class="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div><span class="block text-xs text-base-content/50">Plan year</span><span class="font-semibold">{{ exemption.plan?.year || 'Not set' }}</span></div>
              <div><span class="block text-xs text-base-content/50">Items</span><span class="font-semibold tabular-nums">{{ itemCount }}</span></div>
              <div><span class="block text-xs text-base-content/50">Estimated value</span><span class="font-semibold tabular-nums">USD {{ money(totalValue) }}</span></div>
              <div><span class="block text-xs text-base-content/50">Workflow updates</span><span class="font-semibold tabular-nums">{{ store.history.length }}</span></div>
            </div>
          </div>
          <div class="flex shrink-0 flex-wrap gap-2">
            <button v-if="editable" type="button" class="btn btn-primary" @click="openAddItems"><Icon name="lucide:plus" />Add items</button>
            <button v-for="action in visibleWorkflowActions" :key="actionValue(action)" type="button" class="btn btn-success" @click="runAction(actionValue(action))"><Icon name="lucide:workflow" />{{ format(actionLabel(action)) }}</button>
          </div>
        </div>
      </section>

      <div role="tablist" class="tabs tabs-border rounded-t-box border border-base-300 bg-base-100 px-4 pt-2" aria-label="Exemption workspace">
        <button type="button" role="tab" :class="['tab h-12 gap-2', activeTab === 'items' ? 'tab-active' : '']" :aria-selected="activeTab === 'items'" @click="activeTab = 'items'"><Icon name="lucide:rows-3" />Exemption items <span class="badge badge-sm">{{ itemCount }}</span></button>
        <button type="button" role="tab" :class="['tab h-12 gap-2', activeTab === 'history' ? 'tab-active' : '']" :aria-selected="activeTab === 'history'" @click="activeTab = 'history'"><Icon name="lucide:history" />Application history <span class="badge badge-sm">{{ store.history.length }}</span></button>
      </div>

      <section v-show="activeTab === 'items'" role="tabpanel" class="rounded-b-box border border-t-0 border-base-300 bg-base-100">
        <div class="flex flex-col gap-3 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div><h2 class="text-lg font-semibold">Exemption items</h2><p class="mt-1 text-sm text-base-content/55">Review the procurement details and exemption grounds attached to each item.</p></div>
          <button v-if="editable" type="button" class="btn btn-outline btn-sm" @click="openAddItems"><Icon name="lucide:rows-3" />Add more items</button>
        </div>
        <div class="p-3 sm:p-5">
          <div class="max-h-[65vh] overflow-auto rounded-box border border-base-300"><table class="exemption-items-grid table table-sm table-zebra"><thead><tr><th>Row</th><th>Description</th><th>UNSPSC</th><th>Reference</th><th>Method</th><th>Group</th><th>Source of funds</th><th>Unit</th><th class="text-right">Quantity</th><th class="text-right">Unit cost</th><th class="text-right">Total</th><th>Quarter</th><th>Expense</th><th>Award type</th><th>Exemption grounds</th><th>APP line</th><th>Actions</th></tr></thead><tbody><tr v-if="!exemption.items?.length"><td colspan="17" class="empty-grid py-16 text-center"><span class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-base-200"><Icon name="lucide:clipboard-plus" class="h-5 w-5 text-base-content/55" /></span><p class="font-medium">No exemption items yet</p><p class="mt-1 text-sm text-base-content/55">Add the items that require an exemption before sending this application for review.</p><button v-if="editable" type="button" class="btn btn-primary btn-sm mt-4" @click="openAddItems"><Icon name="lucide:plus" />Add items</button></td></tr><tr v-for="(item, index) in exemption.items" :key="item.id" class="align-top"><td>{{ index + 1 }}</td><td class="whitespace-pre-wrap">{{ item.description }}</td><td>{{ item.unspsc ? `${item.unspsc.code} · ${item.unspsc.name}` : '—' }}</td><td class="font-mono">{{ item.reference_no || '—' }}</td><td>{{ item.procurementmethod?.name || '—' }}</td><td>{{ item.procurementgroup?.name || '—' }}</td><td>{{ item.sourceoffunds?.name || '—' }}</td><td>{{ item.unitofmeasure?.name || '—' }}</td><td class="text-right">{{ item.quantity }}</td><td class="text-right font-mono">{{ money(item.unit_cost) }}</td><td class="text-right font-mono font-semibold">{{ money(item.total_cost ?? Number(item.quantity || 0) * Number(item.unit_cost || 0)) }}</td><td>{{ item.quarter || '—' }}</td><td>{{ item.expensecategory || '—' }}</td><td>{{ item.award_type === 'FRAMEWORK' ? 'Framework' : 'Award' }}</td><td><div class="min-w-80 space-y-2"><div v-for="ground in item.grounds || []" :key="ground.id || ground.exemption_type_id"><span class="badge badge-outline badge-sm">{{ ground.exemption_type?.name || ground.type_snapshot?.name || 'Exemption' }}</span><p class="mt-1 max-w-md whitespace-normal text-sm">{{ ground.justification }}</p></div></div></td><td>{{ item.promoted_item?.uuid ? 'Added' : '—' }}</td><td><div v-if="editable" class="join"><button type="button" class="btn btn-xs join-item" aria-label="Edit item" @click="openItem(item)"><Icon name="lucide:pencil" /></button><button type="button" class="btn btn-error btn-xs join-item" aria-label="Delete item" @click="removeItem(item)"><Icon name="lucide:trash-2" /></button></div></td></tr></tbody></table></div>
          <p v-if="exemption.items?.length" class="mt-3 flex items-center gap-2 text-xs text-base-content/50"><Icon name="lucide:move-horizontal" />Scroll horizontally to review the remaining item fields.</p>
        </div>
      </section>

      <section v-show="activeTab === 'history'" role="tabpanel" class="rounded-b-box border border-t-0 border-base-300 bg-base-100">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 px-5 py-4 sm:px-6"><div><h2 class="text-lg font-semibold">Application history</h2><p class="mt-1 text-sm text-base-content/55">Comments and workflow decisions in chronological order.</p></div><span class="badge badge-ghost">{{ store.history.length }} update{{ store.history.length === 1 ? '' : 's' }}</span></div>
        <div class="p-5 sm:p-6"><div v-if="!store.history.length" class="rounded-box border border-dashed border-base-300 py-10 text-center text-sm text-base-content/50"><Icon name="lucide:messages-square" class="mx-auto mb-2 h-7 w-7" />No history has been recorded yet.</div><ol v-else class="space-y-4"><li v-for="entry in store.history" :key="entry.id" class="flex items-start gap-3"><div class="avatar placeholder shrink-0"><div class="w-10 rounded-full bg-primary text-primary-content"><span class="text-sm font-semibold">{{ initials(entry.user || entry.actor) }}</span></div></div><article class="min-w-0 flex-1 rounded-box border border-base-200 bg-base-100"><header class="flex flex-wrap items-start justify-between gap-2 border-b border-base-200 px-4 py-3"><div><p class="font-semibold">{{ person(entry.user || entry.actor) }}</p><p v-if="(entry.user || entry.actor)?.email" class="text-xs text-base-content/50">{{ (entry.user || entry.actor).email }}</p></div><time class="flex items-center gap-1 whitespace-nowrap text-xs text-base-content/50" :datetime="entry.created_at"><Icon name="lucide:clock-3" class="h-3.5 w-3.5" />{{ formatDateTime(entry.created_at) }}</time></header><div class="space-y-3 px-4 py-3"><div class="flex flex-wrap items-center gap-2"><span class="badge badge-primary badge-sm">{{ format(entry.action) }}</span><span class="badge badge-ghost badge-sm">{{ format(entry.from_status) }}</span><Icon name="lucide:arrow-right" class="h-3.5 w-3.5 text-base-content/40" /><span class="badge badge-outline badge-sm">{{ format(entry.to_status) }}</span></div><p v-if="entry.comment" class="whitespace-pre-wrap text-sm leading-6">{{ entry.comment }}</p><p v-else class="text-sm italic text-base-content/45">No comment was added.</p></div></article></li></ol></div>
      </section>
    </div>
    <Loader :loading="store.loading" />
    <dialog ref="itemDialog" class="modal"><div class="modal-box max-w-5xl"><h3 class="mb-4 text-lg font-bold">{{ editingItem ? 'Edit' : 'Add' }} exemption item</h3><ExemptionsItemForm :form="itemForm" :saving="saving" :minimum-service-delivery-standards="serviceDeliveryStandards" @submit="saveItem" @cancel="itemDialog.close()" /></div><form method="dialog" class="modal-backdrop"><button>close</button></form></dialog>
    <dialog ref="commentDialog" class="modal">
      <div :class="['modal-box max-h-[90vh] w-11/12 overflow-hidden p-0', isSubmission ? 'max-w-5xl' : 'max-w-xl']">
        <header class="flex items-start gap-4 border-b border-base-200 p-6">
          <span class="rounded-box bg-primary/10 p-3 text-primary"><Icon :name="isSubmission ? 'lucide:git-branch' : 'lucide:workflow'" class="h-6 w-6" /></span>
          <div class="min-w-0 flex-1"><h3 class="text-xl font-semibold">{{ format(pendingAction) }}</h3><p class="mt-1 text-sm text-base-content/65">{{ isSubmission ? 'Choose the people responsible for reviewing and approving this exemption.' : 'Add a comment before recording this workflow action.' }}</p></div>
          <button type="button" class="btn btn-circle btn-ghost btn-sm" aria-label="Close" :disabled="submittingAction" @click="closeActionDialog"><Icon name="lucide:x" /></button>
        </header>
        <div class="max-h-[calc(90vh-10rem)] space-y-6 overflow-y-auto p-6">
          <template v-if="isSubmission">
            <div v-if="loadingWorkflow" class="flex items-center justify-center gap-3 py-14 text-base-content/60"><span class="loading loading-spinner loading-md" />Loading eligible exemption reviewers and approvers…</div>
            <template v-else>
              <section>
                <h4 class="font-semibold">1. Choose an approval route</h4>
                <p class="mt-1 text-sm text-base-content/60">Review happens before approval. Every selected user must act before their stage is complete.</p>
                <div class="mt-3 grid gap-3 lg:grid-cols-3">
                  <label v-for="path in approvalPaths" :key="path.value" :class="['cursor-pointer rounded-box border p-4 transition', selectedPath === path.value ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-base-300 hover:border-primary/40']">
                    <span class="flex items-start gap-3"><input v-model="selectedPath" type="radio" name="exemption-approval-path" :value="path.value" class="radio radio-primary radio-sm mt-0.5" @change="resetSelections"><span><span class="block font-medium">{{ path.label }}</span><span class="mt-1 block text-xs leading-5 text-base-content/60">{{ path.description }}</span></span></span>
                  </label>
                </div>
              </section>
              <div class="grid gap-5 lg:grid-cols-2">
                <section class="rounded-box border border-base-300 p-4">
                  <div class="flex items-center justify-between gap-2"><div><h4 class="font-semibold">2. Exemption reviewers</h4><p class="text-xs text-base-content/60">Users in this entity permitted to review exemptions.</p></div><span class="badge badge-primary badge-soft">{{ selectedReviewerIds.length }} selected</span></div>
                  <div v-if="!eligibleReviewers.length" class="alert alert-warning mt-4 text-sm"><Icon name="lucide:user-x" />No eligible exemption reviewers were found.</div>
                  <div v-else class="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1"><label v-for="person in eligibleReviewers" :key="person.id" class="flex cursor-pointer items-center gap-3 rounded-field border border-base-200 p-3 hover:bg-base-200/50"><input v-model="selectedReviewerIds" type="checkbox" :value="person.id" class="checkbox checkbox-primary checkbox-sm" :disabled="reviewerDisabled(person.id)"><span class="min-w-0"><span class="block text-sm font-medium">{{ personName(person) }}</span><span class="block truncate text-xs text-base-content/55">{{ person.email }}</span></span></label></div>
                </section>
                <section class="rounded-box border border-base-300 p-4">
                  <div class="flex items-center justify-between gap-2"><div><h4 class="font-semibold">3. Exemption approvers</h4><p class="text-xs text-base-content/60">Users in this entity permitted to approve exemptions.</p></div><span class="badge badge-primary badge-soft">{{ selectedApproverIds.length }} selected</span></div>
                  <div v-if="!eligibleApprovers.length" class="alert alert-warning mt-4 text-sm"><Icon name="lucide:user-x" />No eligible exemption approvers were found.</div>
                  <div v-else class="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1"><label v-for="person in eligibleApprovers" :key="person.id" class="flex cursor-pointer items-center gap-3 rounded-field border border-base-200 p-3 hover:bg-base-200/50"><input v-model="selectedApproverIds" type="checkbox" :value="person.id" class="checkbox checkbox-primary checkbox-sm" :disabled="approverDisabled(person.id)"><span class="min-w-0"><span class="block text-sm font-medium">{{ personName(person) }}</span><span class="block truncate text-xs text-base-content/55">{{ person.email }}</span></span></label></div>
                </section>
              </div>
            </template>
          </template>
          <label v-if="!loadingWorkflow" class="fieldset"><span class="fieldset-legend">Comment{{ pendingAction.includes('send_back') ? ' (required)' : ' (optional)' }}</span><textarea v-model.trim="comment" class="textarea textarea-bordered w-full" rows="4" :required="pendingAction.includes('send_back')" :placeholder="isSubmission ? 'Optional note for the selected reviewers.' : 'Add a note for the workflow history.'" /></label>
          <div v-if="actionError" class="alert alert-error py-3 text-sm"><Icon name="lucide:circle-alert" /><span>{{ actionError }}</span></div>
        </div>
        <footer class="flex items-center justify-between gap-3 border-t border-base-200 bg-base-200/30 px-6 py-4"><p class="text-xs text-base-content/60">{{ isSubmission ? 'The exemption becomes read-only after submission.' : 'This decision is recorded in the workflow history.' }}</p><div class="flex gap-2"><button type="button" class="btn btn-ghost" :disabled="submittingAction" @click="closeActionDialog">Cancel</button><button type="button" class="btn btn-primary" :disabled="actionConfirmDisabled" @click="confirmAction"><span v-if="submittingAction" class="loading loading-spinner loading-sm" />{{ isSubmission ? 'Start approval workflow' : 'Continue' }}</button></div></footer>
      </div>
      <form method="dialog" class="modal-backdrop"><button :disabled="submittingAction">close</button></form>
    </dialog>
    <dialog v-if="exemption" ref="addItemsDialog" class="modal" @cancel.prevent="closeAddItems">
      <div class="modal-box flex h-dvh max-h-dvh w-screen max-w-none flex-col rounded-none p-0">
        <header class="flex shrink-0 items-center justify-between gap-4 border-b border-base-300 bg-base-100 px-4 py-3 sm:px-6">
          <div class="flex min-w-0 items-center gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-box bg-primary/10 text-primary"><Icon name="lucide:list-plus" class="h-5 w-5" /></span><div class="min-w-0"><h2 class="truncate text-lg font-bold">Add exemption items</h2><p class="truncate text-sm text-base-content/55">{{ exemption.title }} · APP {{ exemption.plan?.year || 'Not set' }}</p></div></div>
          <button type="button" class="btn btn-circle btn-ghost" aria-label="Close Add items" @click="closeAddItems"><Icon name="lucide:x" class="h-5 w-5" /></button>
        </header>
        <div class="min-h-0 flex-1 overflow-hidden bg-base-200/40">
          <AnnualprocurementplansItemAdd v-if="exemption.plan?.uuid" embedded :plan-uuid="exemption.plan.uuid" :exemption-uuid="String(route.params.uuid)" @uploaded="handleItemsUploaded" />
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } });
const route = useRoute();
const store = useExemptionStore();
const exemption = computed(() => store.current);
const { canEdit } = useCheckPermission('exemptions');
const editable = computed(() => canEdit.value && ['DRAFT', 'RETURNED'].includes(exemption.value?.status));
const activeTab = ref('items');
const itemCount = computed(() => exemption.value?.items?.length || 0);
const totalValue = computed(() => (exemption.value?.items || []).reduce((sum, item) => sum + Number(item.total_cost ?? Number(item.quantity || 0) * Number(item.unit_cost || 0)), 0));
const actionValue = action => action?.action || action;
const actionLabel = action => action?.label || actionValue(action);
const visibleWorkflowActions = computed(() => store.workflowActions.filter((action) => {
  const value = actionValue(action);
  return itemCount.value > 0 || !['submit_for_review', 'resubmit_for_review'].includes(value);
}));
const format = value => ({ PENDING_ADMIN_AUTHORIZATION: 'Awaiting admin handler', PENDING_MANAGER_REVIEW: 'Awaiting admin reviewer', PENDING_APPROVER_DECISION: 'Awaiting admin approver', approve: 'Submit for admin approval' }[value] || String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase()));
const statusLabel = computed(() => format(exemption.value?.status));
const statusBadge = computed(() => ({ APPROVED: 'badge-success', DRAFT: 'badge-warning', RETURNED: 'badge-error', PENDING_ADMIN_AUTHORIZATION: 'badge-info', PENDING_MANAGER_REVIEW: 'badge-info', PENDING_APPROVER_DECISION: 'badge-info' }[exemption.value?.status] || 'badge-ghost'));
const money = value => Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const person = user => user ? ([user.name, user.lastname].filter(Boolean).join(' ') || user.email || 'User') : 'User';
const initials = user => person(user).split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'U';
const formatDateTime = value => { if (!value) return 'Date unavailable'; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }); };
const clonePlain = value => JSON.parse(JSON.stringify(value));
const blankItem = () => ({ description: '', grounds: [], reference_no: '', procurementmethod_id: null, procurementgroup_id: null, sourceoffunds_id: null, unitofmeasure_id: null, quantity: 1, unit_cost: 0, expensecategory: 'MOOE', award_type: 'AWARD', quarter: null, bid_notice_publication_date: '', minimum_service_delivery_standard_id: null, comments: '' });
const itemDialog = ref(null), commentDialog = ref(null), addItemsDialog = ref(null), saving = ref(false), editingItem = ref(null), itemForm = reactive(blankItem()), pendingAction = ref(''), comment = ref('');
const loadingWorkflow = ref(false), submittingAction = ref(false), actionError = ref('');
const selectedPath = ref('SINGLE_REVIEWER_SINGLE_APPROVER'), selectedReviewerIds = ref([]), selectedApproverIds = ref([]);
const approvalPaths = [
  { value: 'SINGLE_REVIEWER_SINGLE_APPROVER', label: 'Single review → single approval', description: 'One reviewer recommends, then one approver decides.' },
  { value: 'MULTIPLE_REVIEWERS_SINGLE_APPROVER', label: 'Multiple reviews → single approval', description: 'Every selected reviewer recommends before one approver decides.' },
  { value: 'MULTIPLE_REVIEWERS_MULTIPLE_APPROVERS', label: 'Multiple reviews → multiple approvals', description: 'Every selected reviewer and every selected approver must act.' },
];
const isSubmission = computed(() => ['submit_for_review', 'resubmit_for_review'].includes(pendingAction.value));
const eligibleReviewers = computed(() => store.workflowContext?.eligible_reviewers ?? []);
const eligibleApprovers = computed(() => store.workflowContext?.eligible_approvers ?? []);
const routeSelectionValid = computed(() => { const reviewers = selectedReviewerIds.value.length; const approvers = selectedApproverIds.value.length; if (selectedPath.value === 'SINGLE_REVIEWER_SINGLE_APPROVER') return reviewers === 1 && approvers === 1; if (selectedPath.value === 'MULTIPLE_REVIEWERS_SINGLE_APPROVER') return reviewers >= 2 && approvers === 1; return reviewers >= 2 && approvers >= 2; });
const actionConfirmDisabled = computed(() => submittingAction.value || loadingWorkflow.value || (isSubmission.value && !routeSelectionValid.value));
const serviceDeliveryStandards = ref([]);
const client = usePeClient();
const openAddItems = () => addItemsDialog.value?.showModal();
const closeAddItems = () => addItemsDialog.value?.close();
const handleItemsUploaded = async () => { await store.fetchOne(route.params.uuid); closeAddItems(); };
const openItem = (item = null) => { editingItem.value = item; Object.assign(itemForm, blankItem(), item ? { ...item, grounds: clonePlain(item.grounds || []) } : {}); itemDialog.value.showModal(); };
const saveItem = async () => { saving.value = true; const payload = { ...itemForm, grounds: itemForm.grounds.map(({ exemption_type_id, justification, requested_terms }) => ({ exemption_type_id, justification, requested_terms })), bid_notice_publication_date: itemForm.bid_notice_publication_date || null }; const ok = editingItem.value ? await store.updateItem(route.params.uuid, editingItem.value.id, payload) : await store.addItem(route.params.uuid, payload); saving.value = false; if (ok) itemDialog.value.close(); };
const removeItem = async item => { if (window.confirm(`Remove “${item.description}”?`)) await store.removeItem(route.params.uuid, item.id); };
const resetSelections = () => { selectedReviewerIds.value = []; selectedApproverIds.value = []; };
const personName = user => [user.name, user.lastname].filter(Boolean).join(' ') || user.email;
const reviewerDisabled = id => selectedPath.value === 'SINGLE_REVIEWER_SINGLE_APPROVER' && selectedReviewerIds.value.length >= 1 && !selectedReviewerIds.value.includes(id);
const approverDisabled = id => selectedPath.value !== 'MULTIPLE_REVIEWERS_MULTIPLE_APPROVERS' && selectedApproverIds.value.length >= 1 && !selectedApproverIds.value.includes(id);
const closeActionDialog = () => { if (!submittingAction.value) commentDialog.value?.close(); };
const runAction = async (action) => { pendingAction.value = action; comment.value = ''; actionError.value = ''; resetSelections(); commentDialog.value.showModal(); if (['submit_for_review', 'resubmit_for_review'].includes(action)) { loadingWorkflow.value = true; await store.refreshWorkflow(route.params.uuid); loadingWorkflow.value = false; } };
const confirmAction = async () => { actionError.value = ''; if (pendingAction.value.includes('send_back') && !comment.value) { actionError.value = 'A comment is required for this action.'; return; } const context = isSubmission.value ? { path_type: selectedPath.value, reviewer_ids: selectedReviewerIds.value, approver_ids: selectedApproverIds.value } : {}; submittingAction.value = true; const ok = await store.transition(route.params.uuid, pendingAction.value, comment.value || null, context); submittingAction.value = false; if (ok) closeActionDialog(); else actionError.value = 'The workflow action could not be completed. Review the error message and try again.'; };
onMounted(async () => {
  const [, , standardsResponse] = await Promise.all([
    store.fetchOne(route.params.uuid),
    store.refreshWorkflow(route.params.uuid),
    client('/api/v1/minimum-service-delivery-standards/list'),
  ]);
  serviceDeliveryStandards.value = standardsResponse?.data ?? standardsResponse ?? [];
});
</script>

<style scoped>
.exemption-items-grid { width: max-content; min-width: 100%; border-collapse: separate; border-spacing: 0; }
.exemption-items-grid th { position: sticky; top: 0; z-index: 2; white-space: nowrap; background: var(--color-base-200); }
.exemption-items-grid tr > :nth-child(2):not(.empty-grid) { position: sticky; left: 0; z-index: 3; box-sizing: border-box; width: 18rem; min-width: 18rem; max-width: 18rem; border-right: 2px solid var(--color-base-300); background: var(--color-base-100); overflow-wrap: anywhere; }
.exemption-items-grid thead tr > :nth-child(2) { z-index: 4; background: var(--color-base-200); }
</style>
