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
        <div v-if="tender.status !== 'UNDER_EVALUATION'" class="alert alert-info"><Icon name="lucide:info" class="h-5 w-5" />Committee appointment becomes available at the Evaluation stage.</div>
        <div v-else-if="!eligibleMembers.length" class="alert alert-warning"><Icon name="lucide:user-x" class="h-5 w-5" />No eligible users were found for this tender.</div>

        <div v-if="tender.status === 'UNDER_EVALUATION'" class="overflow-x-auto rounded-lg border border-base-200">
          <table class="table table-sm">
            <thead><tr><th>Required role</th><th class="min-w-72">Assigned user</th><th>Assignment status</th><th class="w-32 text-center">Chairperson</th></tr></thead>
            <tbody>
              <tr v-for="slot in requiredRoleSlots" :key="slot.key" :class="roleAssignments[slot.key] ? 'bg-success/5' : 'bg-error/5'">
                <td><p class="font-medium">{{ slot.label }}</p><p class="text-xs text-base-content/50">{{ slot.description }}</p><span class="badge badge-sm mt-1" :class="slot.voting ? 'badge-success badge-outline' : 'badge-ghost'">{{ slot.voting ? 'Voting' : 'Non-voting' }}</span></td>
                <td>
                  <select v-model="roleAssignments[slot.key]" class="select select-sm w-full" :class="roleAssignments[slot.key] ? 'select-success' : 'select-error'" :disabled="!editable" @change="onRoleAssignmentChanged">
                    <option value="">Select a user</option>
                    <option v-for="member in eligibleMembers" :key="member.key" :value="member.key" :disabled="roleMemberAlreadyAssigned(member.key, slot.key)">{{ member.name }} — {{ member.email }}</option>
                  </select>
                </td>
                <td>
                  <div v-if="assignedMember(slot)" class="flex items-center gap-2 text-sm text-success"><Icon name="lucide:circle-check" class="h-4 w-4" /><span><strong>{{ assignedMember(slot).name }}</strong> assigned</span></div>
                  <div v-else class="flex items-center gap-2 text-sm font-semibold text-error"><Icon name="lucide:circle-alert" class="h-4 w-4" /><span>No user assigned</span></div>
                </td>
                <td class="text-center"><input v-if="slot.voting" v-model.number="chairpersonUserId" type="radio" class="radio radio-primary radio-sm" :value="assignedMember(slot)?.user_id" :disabled="!editable || !assignedMember(slot)" :aria-label="`Make the ${slot.label} member chairperson`"><span v-else class="text-base-content/30">—</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="evaluation && evaluation.status !== 'COMMITTEE_SETUP'" role="alert" class="alert alert-success"><Icon name="lucide:circle-check" class="h-5 w-5" /><div><p class="font-semibold">Committee appointed</p><p class="text-sm">Members were notified and this tender is now available on each member’s My Evaluations page.</p></div></div>

        <footer v-if="editable" class="flex flex-col gap-3 border-t border-base-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p class="text-sm font-medium">{{ assignedRoleCount }} of {{ requiredRoleSlots.length }} required roles assigned</p><p class="text-xs" :class="committeeReady ? 'text-success' : 'text-error'">{{ committeeReadinessMessage }}</p></div>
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
const chairpersonUserId = ref(null)
const roleAssignments = reactive({})
const evaluation = ref(null)
const configuration = ref({ demo_mode: false, minimum_committee_members: 4 })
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
const assignedMember = slot => eligibleMembers.value.find(member => member.key === roleAssignments[slot.key]) || null
const assignedSlots = computed(() => requiredRoleSlots.value.filter(slot => assignedMember(slot)))
const assignedRoleCount = computed(() => assignedSlots.value.length)
const committeeReady = computed(() => {
  if (assignedRoleCount.value !== requiredRoleSlots.value.length || !chairpersonUserId.value) return false
  return assignedSlots.value.some(slot => slot.voting && Number(assignedMember(slot)?.user_id) === Number(chairpersonUserId.value))
})
const committeeReadinessMessage = computed(() => {
  if (committeeReady.value) return 'Composition is complete and ready to appoint.'
  if (assignedRoleCount.value !== requiredRoleSlots.value.length) return 'Assign a user to every required role.'
  return 'Choose one voting member as chairperson.'
})
const editable = computed(() => can('can.assign.evaluationcommittees') && props.tender.status === 'UNDER_EVALUATION' && (!evaluation.value || ['COMMITTEE_SETUP', 'COMMITTEE_APPOINTED'].includes(evaluation.value.status)))
const committeeSource = ref('ENTITY')
const committeeSourceDescription = computed(() => committeeSource.value === 'APP'
  ? 'Assign eligible members from the approved Annual Procurement Plan roster to each required role.'
  : 'Assign active users from this entity account to each required role.')

function roleMemberAlreadyAssigned(memberKey, currentSlotKey) {
  return Object.entries(roleAssignments).some(([slotKey, assignedKey]) => slotKey !== currentSlotKey && assignedKey === memberKey)
}

function onRoleAssignmentChanged() {
  const chairpersonStillAssigned = assignedSlots.value.some(slot => slot.voting && Number(assignedMember(slot)?.user_id) === Number(chairpersonUserId.value))
  if (!chairpersonStillAssigned) chairpersonUserId.value = null
}

function slotKeyForExpertise(expertise) {
  if (configuration.value.demo_mode) return 'TRAINING_CHAIRPERSON'
  if (['USER_DEPARTMENT', 'TECHNICAL'].includes(expertise)) return 'REQUIREMENTS'
  if (expertise === 'FINANCE') return 'FINANCE'
  if (expertise === 'PMU') return 'PMU'
  return 'ADDITIONAL'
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
    configuration.value = workspace.data?.configuration ?? configuration.value
    for (const key of Object.keys(roleAssignments)) delete roleAssignments[key]
    for (const member of workspace.data?.committee ?? []) {
      const slotKey = slotKeyForExpertise(member.expertise_area)
      roleAssignments[slotKey] = member.evaluationcommittee_id ? `roster:${member.evaluationcommittee_id}` : `user:${member.user_id}`
    }
    chairpersonUserId.value = (workspace.data?.committee ?? []).find(member => member.is_chairperson)?.user_id ?? null
  }
  loading.value = false
}

async function appoint() {
  saving.value = true
  message.value = ''
  const selected = assignedSlots.value.map(slot => ({ member: assignedMember(slot), expertise: slot.expertise }))
  const result = await api.assignCommittee(props.tender.uuid, {
    member_ids: selected.filter(({ member }) => member.source === 'plan').map(({ member }) => member.roster_id),
    user_ids: selected.filter(({ member }) => member.source === 'manual').map(({ member }) => member.user_id),
    chairperson_user_id: chairpersonUserId.value,
    member_roles: Object.fromEntries(selected.map(({ member, expertise }) => [member.user_id, expertise])),
  })
  messageOk.value = result.ok
  message.value = result.ok ? 'Committee appointed and notification emails sent.' : result.error
  if (result.ok) { await load(); emit('updated') }
  saving.value = false
}

onMounted(load)
</script>
