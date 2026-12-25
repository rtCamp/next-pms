<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { ErrorMessage, FormLabel, Slider, Spinner, TextInput } from "frappe-ui";
import { floatToTime } from "@/utils/format";
import type { DurationInputProps } from "./types";
import {
  SLIDER_STEP_HOURS,
  clampHours,
  formatHoursBalance,
  normalizeCommittedHours,
  sanitizeHoursInput,
  timeToFloat,
} from "./utils";

const props = withDefaults(defineProps<DurationInputProps>(), {
  modelValue: 0,
  maxDuration: 8,
  hoursLeft: 8,
  size: "sm",
  variant: "subtle",
});

const emit = defineEmits<{ "update:modelValue": [value: number] }>();

const generatedId = useId();
const inputId = computed(() => props.id ?? generatedId);
const errorId = computed(() => `${inputId.value}-error`);

// Text being typed; null when the field shows the committed value.
const draftValue = ref<string | null>(null);

const maxHours = computed(() => Math.max(props.maxDuration, 0));
const sliderValue = computed(() => [
  clampHours(props.modelValue, maxHours.value),
]);
const inputValue = computed(
  () => draftValue.value ?? floatToTime(props.modelValue),
);
const balance = computed(() => props.hoursLeft - props.modelValue);
const isOver = computed(() => balance.value < 0);
const balanceText = computed(() =>
  isOver.value
    ? `${formatHoursBalance(Math.abs(balance.value))} over`
    : `${formatHoursBalance(balance.value)} left`,
);

function setModel(hours: number) {
  if (hours !== props.modelValue) emit("update:modelValue", hours);
}

function onSliderChange(values: number[] | undefined) {
  setModel(values?.[0] ?? 0);
}

function onFocus(event: FocusEvent) {
  draftValue.value = floatToTime(props.modelValue);
  (event.target as HTMLInputElement).select();
}

function onInput(event: Event) {
  const input = event.target as HTMLInputElement;
  const sanitized = sanitizeHoursInput(input.value);
  // When the draft doesn't change (a rejected character), Vue won't re-render,
  // so the DOM has to be corrected here.
  input.value = sanitized;
  draftValue.value = sanitized;
}

function commitInput() {
  const hours = normalizeCommittedHours(
    timeToFloat(draftValue.value ?? floatToTime(props.modelValue)),
    maxHours.value,
    props.allowOverflow,
  );
  draftValue.value = null;
  setModel(hours);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") {
    (event.target as HTMLInputElement).blur();
  } else if (event.key === "Escape") {
    event.preventDefault();
    draftValue.value = null;
  }
}
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <div v-if="label" class="flex items-center justify-between gap-2">
      <FormLabel :id="inputId" :label="label" :required="required" />
      <span
        class="text-sm tabular-nums"
        :class="isOver ? 'text-ink-red-7' : 'text-ink-gray-5'"
      >
        {{ balanceText }}
      </span>
    </div>
    <div class="flex items-center gap-3">
      <Slider
        class="min-w-0 flex-1"
        :model-value="sliderValue"
        :min="0"
        :max="maxHours"
        :step="SLIDER_STEP_HOURS"
        :disabled="disabled"
        :aria-label="label || 'Duration'"
        @update:model-value="onSliderChange"
      />
      <div
        class="grid shrink-0 tabular-nums"
        :class="size === 'md' ? 'text-base' : 'text-sm'"
      >
        <span
          aria-hidden="true"
          class="invisible col-start-1 row-start-1 h-0 whitespace-nowrap border border-transparent"
          :class="size === 'md' ? 'px-2.5' : 'px-2'"
        >
          00:00
        </span>
        <TextInput
          :id="inputId"
          class="col-start-1 row-start-1 w-0 min-w-full"
          :model-value="inputValue"
          :size="size"
          :variant="variant"
          :disabled="disabled"
          :required="required"
          inputmode="decimal"
          placeholder="00:00"
          :aria-label="label || id ? undefined : 'Duration'"
          :aria-invalid="error ? true : undefined"
          :aria-errormessage="error ? errorId : undefined"
          @focus="onFocus"
          @input="onInput"
          @blur="commitInput"
          @keydown="onKeydown"
        >
          <template v-if="loading" #suffix>
            <Spinner class="size-4" />
          </template>
        </TextInput>
      </div>
    </div>
    <ErrorMessage v-if="error" :id="errorId" :message="error" />
  </div>
</template>
