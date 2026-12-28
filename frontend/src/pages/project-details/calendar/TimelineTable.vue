<script setup lang="ts">
import { computed } from "vue";
import { Avatar, ScrollArea } from "frappe-ui";
import {
  List,
  ListCell,
  ListHeader,
  ListHeaderCell,
  ListRow,
  ListRows,
} from "frappe-ui/list";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import { formatProjectDate } from "@/utils/date";
import AvatarStack from "./AvatarStack.vue";
import { isOverdue } from "./calendar";
import type { TableColumn } from "./constants";
import { CALENDAR_HELP } from "./help";
import ItemActions from "./ItemActions.vue";
import ItemHoverCard from "./ItemHoverCard.vue";
import TodosCell from "./TodosCell.vue";
import type { TimelineItem } from "./types";

const props = defineProps<{
  items: TimelineItem[];
  columns: TableColumn[];
  emptyMessage: string;
  label: string;
}>();

const tracks = computed(
  () => `repeat(${props.columns.length}, minmax(max-content, auto))`,
);

function hasColumn(key: TableColumn["key"]) {
  return props.columns.some((column) => column.key === key);
}
</script>

<template>
  <p v-if="!items.length" class="py-10 text-center text-sm text-ink-gray-5">
    {{ emptyMessage }}
  </p>
  <!-- ScrollArea draws a scrollbar on hover in every browser; the native one
       hides on macOS, which left the actions column out of reach. -->
  <ScrollArea v-else orientation="horizontal">
    <!-- Rows are separate grids; as subgrids they share the List's tracks, so each
         column fits its widest cell. -->
    <List
      :columns="['subgrid']"
      :aria-label="label"
      class="grid min-w-min gap-x-4 whitespace-nowrap list-gap-4 list-row-px-2"
      :style="{ gridTemplateColumns: tracks }"
    >
      <ListHeader class="col-span-full">
        <ListHeaderCell
          v-for="column in columns"
          :key="column.key"
          :class="column.help && 'gap-1.5'"
        >
          {{ column.label }}
          <template v-if="column.help" #suffix>
            <InfoHoverCard :help="CALENDAR_HELP[column.help]" />
          </template>
        </ListHeaderCell>
      </ListHeader>
      <ListRows v-slot="{ item }" :items="items" row-key="name">
        <ListRow class="col-span-full py-3 hover:bg-surface-gray-1">
          <ListCell class="min-w-0 text-ink-gray-8">
            <ItemHoverCard :item="item">
              <span class="flex min-w-0 items-center gap-2">
                <span class="truncate text-base-medium">
                  {{ item.title }}
                </span>
                <span
                  v-if="item.isInternal"
                  class="lucide-lock size-3.5 shrink-0 text-ink-gray-5"
                  role="img"
                  aria-label="Internal"
                />
              </span>
            </ItemHoverCard>
          </ListCell>
          <ListCell class="min-w-0 text-base text-ink-gray-6">
            <span class="truncate">{{ item.categoryLabel }}</span>
          </ListCell>
          <ListCell
            v-if="hasColumn('startDate')"
            class="text-base tabular-nums"
          >
            <span :class="item.startDate && 'text-ink-gray-6'">
              {{ item.startDate ? formatProjectDate(item.startDate) : "—" }}
            </span>
          </ListCell>
          <ListCell class="text-base tabular-nums">
            <span
              v-if="item.plannedEndDate && isOverdue(item)"
              class="inline-flex items-center gap-1 text-ink-red-5"
            >
              <span class="lucide-triangle-alert size-3.5" aria-hidden="true" />
              {{ formatProjectDate(item.plannedEndDate) }}
              <span class="sr-only">(overdue)</span>
            </span>
            <span v-else :class="item.plannedEndDate && 'text-ink-gray-6'">
              {{
                item.plannedEndDate
                  ? formatProjectDate(item.plannedEndDate)
                  : "—"
              }}
            </span>
          </ListCell>
          <ListCell class="text-base tabular-nums">
            <span :class="item.actualEndDate && 'text-ink-gray-6'">
              {{
                item.actualEndDate ? formatProjectDate(item.actualEndDate) : "—"
              }}
            </span>
          </ListCell>
          <ListCell class="text-base">
            <TodosCell :item="item" />
          </ListCell>
          <ListCell class="min-w-0 gap-1.5 text-base text-ink-gray-6">
            <Avatar
              size="xs"
              shape="circle"
              :label="item.owner.fullName"
              :image="item.owner.image"
            />
            <span class="truncate">{{ item.owner.fullName }}</span>
          </ListCell>
          <ListCell>
            <AvatarStack :users="item.watchers" />
          </ListCell>
          <ListCell>
            <ItemActions :item="item" />
          </ListCell>
        </ListRow>
      </ListRows>
    </List>
  </ScrollArea>
</template>
