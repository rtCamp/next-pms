<script setup lang="ts">
import { computed } from "vue";
import { Avatar, Button, Combobox } from "frappe-ui";
import type { LookupOption } from "@/composables/useRemoteLookup";
import FitToOptions from "@/pages/project-details/shared/FitToOptions.vue";

defineProps<{ placeholder: string; options: LookupOption[] }>();

const model = defineModel<string>({ required: true });

const value = computed(() => model.value || null);

function personOf(option: unknown) {
  return option as LookupOption;
}
</script>

<template>
  <FitToOptions
    v-slot="{ sizer, value: shown }"
    :values="[null, ...options.map((option) => option.value)]"
  >
    <!-- eslint-disable better-tailwindcss/no-restricted-classes -- the input sizes to its text, so each copy is as wide as its option -->
    <Combobox
      :model-value="sizer ? shown : value"
      :class="[
        'text-ink-gray-7',
        sizer ? '[&_[data-slot=input]]:[field-sizing:content]' : 'w-full',
      ]"
      :options="options"
      :placeholder="placeholder"
      :aria-label="placeholder"
      open-on-focus
      @update:model-value="model = $event ? String($event) : ''"
    >
      <!-- eslint-enable better-tailwindcss/no-restricted-classes -->
      <template #item-prefix="{ item }">
        <Avatar
          size="xs"
          shape="circle"
          :image="personOf(item).image"
          :label="personOf(item).label"
        />
      </template>
      <template v-if="sizer ? shown : value" #suffix="{ clear }">
        <Button
          class="size-4 shrink-0"
          variant="ghost"
          size="xs"
          icon="lucide-x"
          :label="`Clear ${placeholder.toLowerCase()}`"
          @click.stop="clear()"
        />
      </template>
    </Combobox>
  </FitToOptions>
</template>
