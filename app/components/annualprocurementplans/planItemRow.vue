<template>
  <tr class="group align-top transition-colors hover:bg-base-200/50" :class="{ 'bg-warning/5': isUnresolved }">
    <td>
      <div class="flex items-start gap-2">
        <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md" :class="isUnresolved ? 'bg-warning/10 text-warning' : 'bg-primary/10 text-primary'">
          <Icon :name="isUnresolved ? 'lucide:alert-triangle' : 'lucide:package'" class="h-3.5 w-3.5" />
        </span>
        <div class="min-w-0">
          <div class="font-mono text-xs font-semibold text-base-content/60">{{ item.reference_no || '—' }}</div>
          <div class="line-clamp-1 font-medium" :title="item.description">{{ item.description }}</div>
          <div class="mt-0.5 text-xs text-base-content/50">
            <span class="font-mono">{{ item.unspsc?.code || item.unspsc_code || 'No UNSPSC' }}</span>
            <span v-if="item.unspsc?.name"> · {{ item.unspsc.name }}</span>
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-1">
            <span :class="['badge badge-xs', item.is_utilized ? 'badge-success' : 'badge-warning']">{{ item.is_utilized ? 'Utilized' : 'Available' }}</span>
            <span v-for="flag in activeFlags" :key="flag" class="badge badge-outline badge-xs">{{ flag }}</span>
          </div>
        </div>
      </div>
    </td>
    <td>
      <div :class="['font-medium', groupWarn ? 'text-warning' : '']">{{ groupLabel }}</div>
      <div :class="['mt-1 text-xs', methodWarn ? 'text-warning' : 'text-base-content/55']">{{ methodLabel }}</div>
      <span class="badge badge-outline badge-xs mt-1">{{ item.competition_scope === 'INTERNATIONAL' ? 'International' : 'Domestic' }}</span>
    </td>
    <td>
      <div class="font-medium">{{ sourceOfFundsLabel }}</div>
      <div class="text-xs text-base-content/55">{{ unitLabel }} · {{ item.expensecategory || 'No expense category' }}</div>
      <div class="mt-1 flex flex-wrap items-center gap-1">
        <span class="badge badge-ghost badge-xs whitespace-nowrap">{{ item.award_type === 'FRAMEWORK' ? 'Framework' : 'Award' }}</span>
        <span class="badge badge-outline badge-xs">{{ item.quarter || 'No quarter' }}</span>
      </div>
    </td>
    <td class="text-right font-mono tabular-nums">{{ formatAmount(item.quantity) }}</td>
    <td class="text-right font-mono tabular-nums">{{ formatAmount(item.unit_cost) }}</td>
    <td class="text-right">
      <div class="font-mono font-semibold tabular-nums">{{ formatAmount(item.total_cost) }}</div>
      <div class="mt-1 text-xs text-base-content/50">Balance <span class="font-mono tabular-nums">{{ formatAmount(item.remaining_balance) }}</span></div>
    </td>
    <td>
      <template v-if="item.eoi">
        <DateRange :start="item.eoi_publication_date" :end="item.eoi_closing_date" :days="requirements.eoi_days" />
      </template>
      <span v-else class="text-xs text-base-content/40">—</span>
    </td>
    <td>
      <DateRange :start="item.bid_notice_publication_date" :end="item.bid_closing_date" :days="advertisingDays" />
    </td>
    <td>
      <DateRange :start="requirements.evaluation_start_date" :end="requirements.evaluation_closing_date" :days="allowances.evaluation" />
    </td>
    <td class="text-right font-mono font-semibold tabular-nums">
      {{ item.spoc ? formatDayNumber(allowances.spoc) : '—' }}
    </td>
    <td class="text-right font-mono font-semibold tabular-nums">
      {{ formatDayNumber(allowances.standstill) }}
    </td>
    <td class="text-right font-mono font-semibold tabular-nums">
      {{ formatDayNumber(negotiationDays) }}
    </td>
    <td class="text-right font-mono font-semibold tabular-nums" :title="item.expected_delivery_date ? `Expected ${formatDate(item.expected_delivery_date)}` : ''">
      {{ formatDayNumber(item.lead_time_days) }}
    </td>
    <td class="text-right">
      <div class="font-mono font-bold tabular-nums">{{ formatDayNumber(cycle.planned ?? item.cycle_days) }}</div>
      <span class="badge badge-xs mt-1" :class="scheduleStatusClass">{{ scheduleStatusLabel }}</span>
    </td>
    <td class="w-36 min-w-36">
      <div class="flex items-center justify-end gap-1">
        <AnnualprocurementplansItemView :item="item" :plan-uuid="planUuid" :can-edit-schedule="canEdit && canEditPlan" />
        <AnnualprocurementplansItemAmend v-if="canEdit && canAmend" :plan-uuid="planUuid" :item="item" />
        <AnnualprocurementplansItemEdit v-if="canEdit && canEditPlan && !isApprovedExemptionItem" :plan-uuid="planUuid" :item="item" />
        <AnnualprocurementplansItemReferenceEdit
          v-if="canEdit && canCorrectReference && (isApprovedExemptionItem || !canEditPlan)"
          :plan-uuid="planUuid"
          :item="item"
        />
        <template v-if="canDelete && canEditPlan">
          <button v-if="isApprovedExemptionItem" class="btn btn-error btn-xs" disabled title="Approved exemption items cannot be deleted">
            <Icon name="lucide:trash-2" />
          </button>
          <AnnualprocurementplansItemDelete v-else :plan-uuid="planUuid" :item="item" />
        </template>
      </div>
    </td>
  </tr>
</template>

<script setup>
const DateRange = defineComponent({
  props: {
    start: { type: String, default: '' },
    end: { type: String, default: '' },
    days: { type: Number, default: null },
  },
  setup(rangeProps) {
    const format = value => {
      if (!value) return '—';
      const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
      return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
    };
    return () => h('div', { class: 'whitespace-nowrap text-xs font-medium tabular-nums' }, [
      `${format(rangeProps.start)} → ${format(rangeProps.end)}`,
      rangeProps.days == null
        ? null
        : h('span', { class: 'ml-1 font-normal text-base-content/50' }, `(${rangeProps.days})`),
    ]);
  },
});

const props = defineProps({
  item: { type: Object, required: true },
  planUuid: { type: String, required: true },
  canEdit: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
  canEditPlan: { type: Boolean, default: false },
  canCorrectReference: { type: Boolean, default: false },
  planStatus: { type: String, default: '' },
});

const formatAmount = value => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDate = value => {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
};

const formatDayNumber = value => {
  if (value === null || value === undefined || value === '') return '—';
  const days = Number(value);
  return Number.isFinite(days) ? days.toLocaleString() : '—';
};

const requirements = computed(() => props.item.schedule_requirements ?? {});
const allowances = computed(() => requirements.value.allowance_days ?? {});
const cycle = computed(() => requirements.value.cycle_days ?? {});
const advertisingDays = computed(() => requirements.value.stages?.find(stage => stage.key === 'advertising')?.planned ?? null);
const negotiationDays = computed(() => allowances.value.negotiation ?? props.item.estimated_contract_negotiation_days);
const scheduleStatus = computed(() => String(requirements.value.status ?? 'NOT_ASSESSED').toUpperCase());
const scheduleStatusLabel = computed(() => scheduleStatus.value.split('_').map(word => word.charAt(0) + word.slice(1).toLowerCase()).join(' '));
const scheduleStatusClass = computed(() => ({
  COMPLIANT: 'badge-success',
  COMPLETE: 'badge-success',
  EXEMPTED: 'badge-info',
  NON_COMPLIANT: 'badge-error',
  INCOMPLETE: 'badge-warning',
  CONFIGURATION_MISSING: 'badge-warning',
}[scheduleStatus.value] ?? 'badge-ghost'));

const groupWarn = computed(() => !props.item.procurementgroup && !!props.item.raw_procurementgroup_code);
const methodWarn = computed(() => !props.item.procurementmethod && !!props.item.raw_procurementmethod_code);
const isApprovedExemptionItem = computed(() => props.item.exemption_request_item_id != null);
const canAmend = computed(() =>
  ['AUTHORIZED', 'ACTIVE'].includes(props.planStatus)
  && !props.item.is_locked
  && !props.item.is_utilized,
);

const groupLabel = computed(() => props.item.procurementgroup?.name || props.item.raw_procurementgroup_code || '—');
const methodLabel = computed(() => props.item.procurementmethod?.name || props.item.raw_procurementmethod_code || '—');
const sourceOfFundsLabel = computed(() => props.item.sourceoffunds?.name || props.item.raw_sourceoffunds_name || '—');
const unitLabel = computed(() => props.item.unitofmeasure?.name || props.item.raw_unitofmeasure_name || '—');

const activeFlags = computed(() => [
  props.item.pre_qualification && 'Pre-qual',
  props.item.eoi && 'EOI',
  props.item.spoc && 'SPOC',
  props.item.sustainable_procurement && 'Sustainable',
  props.item.affirmative_procurement && 'Affirmative',
  props.item.procurement_exemption && 'Exemption',
].filter(Boolean));

const isUnresolved = computed(() =>
  (props.item.raw_procurementmethod_code != null && !props.item.procurementmethod_id)
  || (props.item.raw_procurementgroup_code != null && !props.item.procurementgroup_id)
  || (props.item.raw_sourceoffunds_name != null && !props.item.sourceoffunds_id)
  || (props.item.raw_unitofmeasure_name != null && !props.item.unitofmeasure_id),
);
</script>
