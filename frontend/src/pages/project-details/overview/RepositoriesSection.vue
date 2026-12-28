<script setup lang="ts">
import { computed, ref } from "vue";
import { Button } from "frappe-ui";
import { List, ListHeader, ListHeaderCell } from "frappe-ui/list";
import AddRepositoryDialog from "./AddRepositoryDialog.vue";
import { formatCreatedOn } from "./overview";
import OverviewSection from "./OverviewSection.vue";
import RepositoryRow from "./RepositoryRow.vue";
import { useRepositoryConnections } from "./useRepositoryConnections";

const { rows, connectedIds, isBusy, add, unlink } = useRepositoryConnections();

const dialogOpen = ref(false);

const COLUMNS = ["minmax(0,1fr)", "max-content", "2rem"];

// Digits are tabular, so the longest date is the widest.
const widestCreated = computed(() =>
  rows.value
    .map((row) => formatCreatedOn(row.creation))
    .reduce((a, b) => (b.length > a.length ? b : a), ""),
);
</script>

<template>
  <OverviewSection title="Project repository connections">
    <template #actions>
      <Button
        variant="ghost"
        icon="lucide-plus"
        label="Connect repository"
        @click="dialogOpen = true"
      />
    </template>
    <List
      :columns="COLUMNS"
      aria-label="Repository connections"
      class="list-gap-4"
    >
      <!-- Each row is its own grid, so every Created on cell holds the label and the widest date, hidden: all rows then take the same width. -->
      <ListHeader>
        <ListHeaderCell>Repository name</ListHeaderCell>
        <ListHeaderCell class="justify-end">
          <span class="grid justify-items-end">
            <span
              aria-hidden="true"
              class="invisible col-start-1 row-start-1 h-0 whitespace-nowrap text-base tabular-nums"
            >
              {{ widestCreated }}
            </span>
            <span class="col-start-1 row-start-1 whitespace-nowrap">
              Created on
            </span>
          </span>
        </ListHeaderCell>
        <ListHeaderCell><span class="sr-only">Actions</span></ListHeaderCell>
      </ListHeader>
      <p
        v-if="!rows.length"
        class="py-10 text-center text-sm leading-tighter text-ink-gray-5"
      >
        No repositories connected
      </p>
      <template v-else>
        <RepositoryRow
          v-for="(row, index) in rows"
          :key="row.name ?? index"
          :row="row"
          :widest-created="widestCreated"
          :busy="Boolean(row.name) && isBusy(`unlink:${row.name}`)"
          @unlink="row.name && unlink(row.name)"
        />
      </template>
    </List>
    <AddRepositoryDialog
      v-model:open="dialogOpen"
      :connected-ids="connectedIds"
      :is-busy="isBusy"
      :connect="add"
    />
  </OverviewSection>
</template>
