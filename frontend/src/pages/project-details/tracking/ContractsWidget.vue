<script setup lang="ts">
import { computed, ref } from "vue";
import { Button, dialog, toast, Tooltip } from "frappe-ui";
import {
  List,
  ListCell,
  ListHeader,
  ListHeaderCell,
  ListRow,
  ListRows,
} from "frappe-ui/list";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import { useProjectDetails } from "@/pages/project-details/useProjectDetails";
import { useSession } from "@/session";
import ContractDialog from "./ContractDialog.vue";
import {
  formatContractDate,
  toContractRows,
  tracksContractHours,
  withContract,
  withEditedContract,
  withoutRow,
  type ContractForm,
  type ContractInput,
  type ContractRow,
} from "./contracts";
import { TRACKING_HELP } from "./help";
import RowActions from "./RowActions.vue";
import { useTracking } from "./useTracking";

const COLUMNS = [
  { key: "startDate", label: "Start date", width: "88px" },
  { key: "endDate", label: "End date", width: "88px" },
  { key: "hoursBought", label: "Hours bought", width: "88px", right: true },
  {
    key: "hoursUsed",
    label: "Hours used",
    width: "88px",
    right: true,
    help: TRACKING_HELP.contractHours,
  },
  { key: "hoursLeft", label: "Hours left", width: "88px", right: true },
  { key: "salesOrder", label: "Sales order", width: "minmax(max-content,1fr)" },
  {
    key: "salesInvoice",
    label: "Sales invoice",
    width: "minmax(max-content,1fr)",
  },
  { key: "actions", label: "", width: "28px", right: true },
] as const;

/** The columns the server works out only on Fixed Cost and Retainer projects. */
const TRACKED_HOURS = ["hoursUsed", "hoursLeft"] as const;

const { doc, setValue } = useProjectDetails();
const session = useSession();
const { tracking, reload: reloadTracking } = useTracking();

const canEdit = computed(() => session.can("edit_project_billing"));
const columns = computed(() =>
  COLUMNS.filter((column) => canEdit.value || column.key !== "actions"),
);

const rows = computed(() =>
  tracking.value?.contracts
    ? toContractRows(
        tracking.value.contracts,
        tracksContractHours(tracking.value.billing_type),
      )
    : null,
);
const untrackedHint = computed(
  () => `Not tracked for ${tracking.value?.billing_type} projects.`,
);

const addOpen = ref(false);
const editing = ref<ContractRow | null>(null);
const editOpen = computed({
  get: () => editing.value !== null,
  set: (value) => {
    if (!value) editing.value = null;
  },
});
const editInitial = computed<Partial<ContractForm> | undefined>(() =>
  editing.value
    ? {
        startDate: editing.value.startDate,
        endDate: editing.value.endDate,
        hoursBought: String(editing.value.hoursBoughtRaw),
        salesOrder: editing.value.salesOrder,
        salesInvoice: editing.value.salesInvoice,
      }
    : undefined,
);

const current = () => doc.value?.custom_project_budget_hours ?? [];

async function write(
  rows: ReturnType<typeof current>,
  message: string,
): Promise<void> {
  await setValue({ custom_project_budget_hours: rows });
  await reloadTracking();
  toast.success(message);
}

const add = (input: ContractInput) =>
  write(withContract(current(), input), "Contract added");

const edit = (input: ContractInput) =>
  write(
    withEditedContract(current(), editing.value?.name ?? "", input),
    "Contract updated",
  );

function remove(row: ContractRow) {
  dialog.danger({
    title: "Delete contract",
    message:
      "Are you sure you want to delete this contract? This action cannot be undone.",
    confirmLabel: "Delete",
    onConfirm: () => write(withoutRow(current(), row.name), "Contract deleted"),
  });
}
</script>

<template>
  <section
    v-if="rows"
    aria-label="Contracts"
    class="flex min-w-0 flex-1 flex-col gap-3 rounded-6 border border-outline-gray-1 bg-surface-base p-4"
  >
    <div class="flex items-center justify-between">
      <h3 class="text-lg-semibold leading-tighter text-ink-gray-8">
        Contracts
      </h3>
      <Button
        v-if="canEdit"
        variant="subtle"
        icon="lucide-plus"
        label="Add contract"
        @click="addOpen = true"
      />
    </div>
    <div class="overflow-x-auto">
      <List
        :columns="columns.map((column) => column.width)"
        :row-height="40"
        aria-label="Contracts"
        class="min-w-min list-gap-4 list-row-px-2"
      >
        <!-- eslint-disable better-tailwindcss/no-restricted-classes -- 24px header; frappe-ui's ListHeader is 32px and takes no size prop -->
        <ListHeader class="data-[slot=list-header]:h-6">
          <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
          <ListHeaderCell
            v-for="column in columns"
            :key="column.key"
            :class="'right' in column && 'justify-end'"
          >
            {{ column.label }}
            <template v-if="'help' in column" #suffix>
              <InfoHoverCard :help="column.help" />
            </template>
          </ListHeaderCell>
        </ListHeader>
        <p
          v-if="!rows.length"
          class="py-10 text-center text-sm leading-tighter text-ink-gray-5"
        >
          No contracts yet
        </p>
        <ListRows v-else v-slot="{ item }" :items="rows" row-key="id">
          <ListRow>
            <ListCell
              class="min-w-0 text-base leading-tighter tabular-nums text-ink-gray-6"
            >
              <span class="truncate">{{
                formatContractDate(item.startDate)
              }}</span>
            </ListCell>
            <ListCell
              class="min-w-0 text-base leading-tighter tabular-nums text-ink-gray-6"
            >
              <span class="truncate">{{
                formatContractDate(item.endDate)
              }}</span>
            </ListCell>
            <ListCell
              class="min-w-0 justify-end text-base leading-tighter tabular-nums text-ink-gray-6"
            >
              <span class="truncate">{{ item.hoursBought }}</span>
            </ListCell>
            <ListCell
              v-for="key in TRACKED_HOURS"
              :key="key"
              class="min-w-0 justify-end text-base leading-tighter tabular-nums text-ink-gray-6"
            >
              <span v-if="item[key] !== null" class="truncate">{{
                item[key]
              }}</span>
              <Tooltip v-else :text="untrackedHint">
                <span>
                  <span aria-hidden="true">—</span>
                  <span class="sr-only">{{ untrackedHint }}</span>
                </span>
              </Tooltip>
            </ListCell>
            <ListCell
              class="min-w-0 text-base leading-tighter tabular-nums text-ink-gray-6"
            >
              <span class="truncate">{{ item.salesOrder }}</span>
            </ListCell>
            <ListCell
              class="min-w-0 text-base leading-tighter tabular-nums text-ink-gray-6"
            >
              <span class="truncate">{{ item.salesInvoice }}</span>
            </ListCell>
            <ListCell v-if="canEdit" class="justify-end">
              <RowActions
                :label="`Contract actions for ${formatContractDate(item.startDate)} to ${formatContractDate(item.endDate)}`"
                @edit="editing = item"
                @delete="remove(item)"
              />
            </ListCell>
          </ListRow>
        </ListRows>
      </List>
    </div>
    <ContractDialog v-model:open="addOpen" mode="add" :save="add" />
    <ContractDialog
      v-model:open="editOpen"
      mode="edit"
      :initial="editInitial"
      :save="edit"
    />
  </section>
</template>
