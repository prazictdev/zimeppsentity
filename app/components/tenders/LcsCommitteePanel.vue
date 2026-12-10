<template>
  <section class="overflow-hidden rounded-xl border border-base-200 bg-base-100">
    <header class="flex flex-col gap-4 border-b border-base-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-lg font-semibold">Evaluation committee</h2>
          <span class="badge badge-ghost badge-sm">{{ committeeSource === 'APP' ? 'APP roster' : 'Entity users' }}</span>
        </div>
        <p class="mt-1 max-w-3xl text-sm text-base-content/60">{{ committeeSourceDescription }}</p>
      </div>
      <NuxtLink to="/evaluations" class="btn btn-ghost btn-sm self-start sm:self-auto"><Icon name="lucide:clipboard-list" class="h-4 w-4" />My evaluations</NuxtLink>
    </header>

    <div class="space-y-4 p-4 sm:p-5">

      <div v-if="message" class="alert py-2" :class="messageOk ? 'alert-success' : 'alert-error'"><Icon :name="messageOk ? 'lucide:check-circle-2' : 'lucide:alert-triangle'" class="h-4 w-4" /><span class="text-sm">{{ message }}</span></div>
      <div v-if="loading" class="flex items-center gap-2 text-sm text-base-content/50"><span class="loading loading-spinner loading-sm" />Loading eligible committee users…</div>

      <template v-else>
        <div v-if="configuration.demo_mode" role="alert" class="alert alert-soft alert-warning py-2 text-sm"><Icon name="lucide:flask-conical" class="h-4 w-4" /><span>Training mode: select one user, assign a voting role and mark that user as chairperson.</span></div>
        <div v-else-if="configuration.allow_duplicate_committee_users" role="alert" class="alert alert-soft alert-info py-2 text-sm"><Icon name="lucide:flask-conical" class="h-4 w-4" /><span>Non-production mode: the same user may fill more than one committee role.</span></div>
        <div v-if="tender.status !== 'UNDER_EVALUATION'" class="alert alert-info"><Icon name="lucide:info" class="h-5 w-5" />Committee appointment becomes available at the Evaluation stage.</div>
        <div v-else-if="!eligibleMembers.length" class="alert alert-warning"><Icon name="lucide:user-x" class="h-5 w-5" />No eligible users were found for this tender.</div>

        <div v-if="tender.status === 'UNDER_EVALUATION'" class="space-y-3">
          <div v-if="editable" class="flex items-center justify-between gap-3">
            <p class="text-sm text-base-content/60">Required roles are fixed. Add any other specialist roles needed for this evaluation.</p>
            <button type="button" class="btn btn-outline btn-sm shrink-0" @click="addExtraRole"><Icon name="lucide:plus" class="h-4 w-4" />Add extra role</button>
          </div>
          <div class="overflow-x-auto rounded-lg border border-base-200">
          <table class="table table-sm">
            <thead><tr><th>Committee role</th><th class="min-w-72">Assigned user</th><th>{{ evaluationStarted ? 'Evaluation status' : 'Assignment status' }}</th><th class="w-32 text-center">Chairperson</th></tr></thead>
            <tbody>
              <tr v-for="slot in committeeRoleSlots" :key="slot.key" :class="slotRowClass(slot)">
                <td>
                  <template v-if="slot.custom">
                    <div class="flex min-w-64 items-center gap-2">
                      <input v-model.trim="slot.label" type="text" maxlength="100" class="input input-sm w-full" :class="slot.label ? 'input-success' : 'input-error'" placeholder="Enter committee role" :disabled="!editable">
                      <button v-if="editable" type="button" class="btn btn-ghost btn-square btn-sm text-error" aria-label="Remove extra role" @click="removeExtraRole(slot.key)"><Icon name="lucide:trash-2" class="h-4 w-4" /></button>
                    </div>
                    <p class="mt-1 text-xs text-base-content/50">Additional specialist selected for this tender.</p>
                  </template>
                  <template v-else><p class="font-medium">{{ slot.label }}</p><p class="text-xs text-base-content/50">{{ slot.description }}</p></template>
                  <span class="badge badge-sm mt-1" :class="slot.voting ? 'badge-success badge-outline' : 'badge-ghost'">{{ slot.voting ? 'Voting' : 'Non-voting' }}</span>
                </td>
                <td>
                  <select v-model="roleAssignments[slot.key]" class="select select-sm w-full" :class="roleAssignments[slot.key] ? 'select-success' : 'select-error'" :disabled="!editable" @change="onRoleAssignmentChanged">
                    <option value="">Select a user</option>
                    <option v-for="member in eligibleMembers" :key="member.key" :value="member.key" :disabled="roleMemberAlreadyAssigned(member.key, slot.key)">{{ member.name }} — {{ member.email }}</option>
                  </select>
                </td>
                <td>
                  <div v-if="evaluationStarted && assignedMember(slot) && slot.voting && memberHasEvaluated(slot)" class="flex items-center gap-2 text-sm font-semibold text-success"><span class="status status-success status-sm" aria-hidden="true" /><span>Evaluated</span></div>
                  <div v-else-if="evaluationStarted && assignedMember(slot) && slot.voting" class="flex items-center gap-2 text-sm font-semibold text-error"><span class="status status-error status-sm" aria-hidden="true" /><span>Not evaluated</span></div>
                  <div v-else-if="evaluationStarted && assignedMember(slot) && !slot.voting" class="flex items-center gap-2 text-sm text-base-content/60"><span class="status status-neutral status-sm" aria-hidden="true" /><span>Not required</span></div>
                  <div v-else-if="assignedMember(slot)" class="flex items-center gap-2 text-sm text-success"><Icon name="lucide:circle-check" class="h-4 w-4" /><span><strong>{{ assignedMember(slot).name }}</strong> assigned</span></div>
                  <div v-else class="flex items-center gap-2 text-sm font-semibold text-error"><Icon name="lucide:circle-alert" class="h-4 w-4" /><span>No user assigned</span></div>
                </td>
                <td class="text-center"><input v-if="slot.voting" v-model="chairpersonSlotKey" type="radio" class="radio radio-primary radio-sm" :value="slot.key" :disabled="!editable || !assignedMember(slot)" :aria-label="`Make the ${slot.label || 'extra role'} member chairperson`"><span v-else class="text-base-content/30">—</span></td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>

        <div v-if="evaluation && evaluation.status !== 'COMMITTEE_SETUP'" role="alert" class="alert alert-success"><Icon name="lucide:circle-check" class="h-5 w-5" /><div><p class="font-semibold">Committee appointed</p><p class="text-sm">Members were notified and this tender is now available on each member’s My Evaluations page.</p></div></div>

        <footer v-if="editable" class="flex flex-col gap-3 border-t border-base-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p class="text-sm font-medium">{{ assignedRoleCount }} of {{ committeeRoleSlots.length }} committee roles complete</p><p class="text-xs" :class="committeeReady ? 'text-success' : 'text-error'">{{ committeeReadinessMessage }}</p></div>
          <button class="btn btn-primary sm:min-w-44" :disabled="saving || !committeeReady" @click="appoint"><span v-if="saving" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:user-check" class="h-4 w-4" />Appoint committee</button>
        </footer>
      </template>
    </div>
  </section>
</template>

<script setup>
import { useLeastCostSelectionApi } from '~/features/least-cost-selection/api'

const props = defineProps({ tender: { type: Object, required: true } })
const emit = defineEmits(['updated'])
const api = useLeastCostSelectionApi()
const { can } = useCheckPermission('petenders')
const loading = ref(true)
const saving = ref(false)
const eligibleMembers = ref([])
const chairpersonSlotKey = ref('')
const roleAssignments = reactive({})
const extraRoleSlots = ref([])
let extraRoleSequence = 0
const evaluation = ref(null)
const committeeProgress = ref([])
const configuration = ref({ demo_mode: false, minimum_committee_members: 4, allow_duplicate_committee_users: false })
const message = ref('')
const messageOk = ref(false)
const requiredRoleSlots = computed(() => configuration.value.demo_mode
  ? [{ key: 'TRAINING_CHAIRPERSON', expertise: 'TECHNICAL', label: 'Evaluation chairperson', description: 'Performs the evaluation roles in training mode.', voting: true }]
  : [
      { key: 'REQUIREMENTS', expertise: 'USER_DEPARTMENT', label: 'User department / technical expert', description: 'Confirms requirements and technical compliance.', voting: true },
      { key: 'FINANCE', expertise: 'FINANCE', label: 'Finance officer', description: 'Reviews pricing and financial compliance.', voting: true },
      { key: 'ADDITIONAL', expertise: 'COMMERCIAL', label: 'Additional appropriate expert', description: 'Provides relevant commercial, legal or specialist expertise.', voting: true },
      { key: 'PMU', expertise: 'PMU', label: 'PMU adviser', description: 'Advises on procedure and does not vote.', voting: false },
    ])
const committeeRoleSlots = computed(() => [...requiredRoleSlots.value, ...extraRoleSlots.value])
const assignedMember = slot => eligibleMembers.value.find(member => member.key === roleAssignments[slot.key]) || null
const slotIsComplete = slot => Boolean(assignedMember(slot) && slot.label?.trim())
const assignedSlots = computed(() => committeeRoleSlots.value.filter(slotIsComplete))
const assignedRoleCount = computed(() => assignedSlots.value.length)
const evaluationStarted = computed(() => Boolean(evaluation.value) && !['COMMITTEE_SETUP', 'COMMITTEE_APPOINTED'].includes(evaluation.value.status))
const committeeReady = computed(() => {
  if (assignedRoleCount.value !== committeeRoleSlots.value.length || !chairpersonSlotKey.value) return false
  return assignedSlots.value.some(slot => slot.voting && slot.key === chairpersonSlotKey.value)
})
const committeeReadinessMessage = computed(() => {
  if (committeeReady.value) return 'Composition is complete and ready to appoint.'
  if (assignedRoleCount.value !== committeeRoleSlots.value.length) return 'Name every extra role and assign a user to every committee role.'
  return 'Choose one voting member as chairperson.'
})
const editable = computed(() => can('can.assign.evaluationcommittees') && props.tender.status === 'UNDER_EVALUATION' && (!evaluation.value || ['COMMITTEE_SETUP', 'COMMITTEE_APPOINTED'].includes(evaluation.value.status)))
const committeeSource = ref('ENTITY')
const committeeSourceDescription = computed(() => committeeSource.value === 'APP'
  ? 'Assign eligible members from the approved Annual Procurement Plan roster to each required role.'
  : 'Assign active users from this entity account to each required role.')

function roleMemberAlreadyAssigned(memberKey, currentSlotKey) {
  if (configuration.value.allow_duplicate_committee_users) return false
  return Object.entries(roleAssignments).some(([slotKey, assignedKey]) => slotKey !== currentSlotKey && assignedKey === memberKey)
}

function memberHasEvaluated(slot) {
  const userId = assignedMember(slot)?.user_id
  const progress = committeeProgress.value.find(member => member.user_id === userId && member.is_voting)
  return Boolean(progress && progress.total_bids > 0 && progress.completed_bids >= progress.total_bids)
}

function slotRowClass(slot) {
  if (!slotIsComplete(slot)) return 'bg-error/5'
  if (!evaluationStarted.value || !slot.voting) return 'bg-success/5'
  return memberHasEvaluated(slot) ? 'bg-success/5' : 'bg-error/5'
}

function onRoleAssignmentChanged() {
  const chairpersonStillAssigned = assignedSlots.value.some(slot => slot.voting && slot.key === chairpersonSlotKey.value)
  if (!chairpersonStillAssigned) chairpersonSlotKey.value = ''
}

function addExtraRole(role = {}) {
  const slot = { key: `EXTRA_${++extraRoleSequence}`, expertise: role.expertise || 'COMMERCIAL', label: role.label || '', description: '', voting: role.voting ?? true, custom: true }
  extraRoleSlots.value.push(slot)
  return slot
}

function removeExtraRole(slotKey) {
  extraRoleSlots.value = extraRoleSlots.value.filter(slot => slot.key !== slotKey)
  delete roleAssignments[slotKey]
  if (chairpersonSlotKey.value === slotKey) chairpersonSlotKey.value = ''
}

function matchingBaseSlot(expertise) {
  return requiredRoleSlots.value.find(slot => !roleAssignments[slot.key] && (slot.expertise === expertise || (slot.key === 'REQUIREMENTS' && expertise === 'TECHNICAL')))
}

async function load() {
  loading.value = true
  const [eligible, workspace] = await Promise.all([api.eligibleCommittee(props.tender.uuid), api.workspace(props.tender.uuid)])
  if (eligible.ok) {
    const planMembers = (eligible.data?.members ?? []).map(member => ({ key: `roster:${member.id}`, source: 'plan', roster_id: member.id, user_id: member.user_id, name: member.name, email: member.user?.email || member.email }))
    const planUserIds = new Set(planMembers.map(member => member.user_id))
    const manualUsers = (eligible.data?.manual_users ?? []).filter(user => !planUserIds.has(user.id)).map(user => ({ key: `user:${user.id}`, source: 'manual', user_id: user.id, name: `${user.name || ''} ${user.lastname || ''}`.trim(), email: user.email }))
    eligibleMembers.value = [...planMembers, ...manualUsers]
    committeeSource.value = eligible.data?.committee_source ?? 'ENTITY'
    configuration.value = eligible.data?.configuration ?? configuration.value
  }
  if (workspace.ok) {
    evaluation.value = workspace.data?.evaluation ?? null
    committeeProgress.value = workspace.data?.committee ?? []
    configuration.value = workspace.data?.configuration ?? configuration.value
    for (const key of Object.keys(roleAssignments)) delete roleAssignments[key]
    extraRoleSlots.value = []
    chairpersonSlotKey.value = ''
    for (const member of workspace.data?.committee ?? []) {
      const slot = matchingBaseSlot(member.expertise_area) || addExtraRole({ label: member.role, expertise: member.expertise_area, voting: member.is_voting })
      roleAssignments[slot.key] = member.evaluationcommittee_id ? `roster:${member.evaluationcommittee_id}` : `user:${member.user_id}`
      if (member.is_chairperson) chairpersonSlotKey.value = slot.key
    }
  }
  loading.value = false
}

async function appoint() {
  saving.value = true
  message.value = ''
  const selected = assignedSlots.value.map(slot => ({ slot, member: assignedMember(slot) }))
  const result = await api.assignCommittee(props.tender.uuid, {
    assignments: selected.map(({ slot, member }) => ({
      source: member.source,
      roster_id: member.roster_id ?? null,
      user_id: member.user_id,
      expertise_area: slot.expertise,
      role_label: slot.label.trim(),
      is_chairperson: slot.key === chairpersonSlotKey.value,
    })),
  })
  messageOk.value = result.ok
  message.value = result.ok ? 'Committee appointed and notification emails sent.' : result.error
  if (result.ok) { await load(); emit('updated') }
  saving.value = false
}

onMounted(load)
</script>
