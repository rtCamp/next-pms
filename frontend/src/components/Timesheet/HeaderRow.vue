<script setup lang="ts">
import { ListHeader, ListHeaderCell } from "frappe-ui/list";
import { InfoHoverCard } from "@/components/InfoHoverCard";
import LevelLabels from "./LevelLabels.vue";
import { DAY_CELL_CLASS } from "./constants";
import type { HeaderRowProps } from "./types";

defineProps<HeaderRowProps>();
</script>

<template>
  <ListHeader class="bg-surface-base">
    <ListHeaderCell class="gap-1.5">
      <LevelLabels :levels="levels" variant="header" />
      <template v-if="help" #suffix>
        <InfoHoverCard :help="help" />
      </template>
    </ListHeaderCell>
    <ListHeaderCell
      v-for="(day, index) in days"
      :key="`${day}-${index}`"
      :class="DAY_CELL_CLASS"
    >
      {{ day }}
    </ListHeaderCell>
    <ListHeaderCell :class="DAY_CELL_CLASS">
      <span class="inline-flex items-center gap-1" :class="totalHelp && 'pl-5'">
        Total
        <InfoHoverCard v-if="totalHelp" :help="totalHelp" />
      </span>
    </ListHeaderCell>
    <ListHeaderCell>
      <span class="sr-only">Actions</span>
    </ListHeaderCell>
  </ListHeader>
</template>
