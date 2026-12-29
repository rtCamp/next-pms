<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { ErrorMessage, FormLabel, Slider, Spinner, TextInput } from "frappe-ui";
import { floatToTime } from "@/utils/format";
import type { DurationInputProps } from "./types";
import {
  SLIDER_STEP_MINUTES,
  clampHours,
  formatHoursBalance,
  getPreviewMinutes,
  getSliderHours,
  normalizeCommittedHours,
  sanitizeHoursInput,
  timeToFloat,
} from "./utils";

const props = withDefaults(defineProps<DurationInputProps>(), {
  modelValue: 0,
  maxDuration: 8,
  hoursLeft: 8,
  snap: "step",
  size: "sm",
  variant: "subtle",
});

const emit = defineEmits<{
  "update:modelValue": [value: number];
  /** The slider was pressed or released. */
  dragging: [dragging: boolean];
}>();

const generatedId = useId();
const inputId = computed(() => props.id ?? generatedId);
const errorId = computed(() => `${inputId.value}-error`);

// Text being typed; null when the field shows the committed value.
const draftValue = ref<string | null>(null);
// Unsnapped slider minutes during a smooth drag; null otherwise.
const dragValue = ref<number | null>(null);
const isDragging = ref(false);

const maxHours = computed(() => Math.max(props.maxDuration, 0));
const maxMinutes = computed(() => maxHours.value * 60);
const isSmooth = computed(() => props.snap === "smooth");

const committedHours = computed(() =>
  normalizeCommittedHours(
    props.modelValue,
    maxHours.value,
    props.allowOverflow,
  ),
);
const sliderMinutes = computed(
  () =>
    dragValue.value ?? clampHours(committedHours.value, maxHours.value) * 60,
);
const previewHours = computed(() =>
  dragValue.value !== null
    ? getPreviewMinutes(sliderMinutes.value, props.snap) / 60
    : committedHours.value,
);
const inputValue = computed(
  () =>
    draftValue.value ??
    floatToTime(
      dragValue.value !== null ? previewHours.value : props.modelValue,
    ),
);
const balance = computed(() => props.hoursLeft - previewHours.value);
const isOver = computed(() => balance.value < 0);
const balanceText = computed(() =>
  isOver.value
    ? `${formatHoursBalance(Math.abs(balance.value))} over`
    : `${formatHoursBalance(balance.value)} left`,
);
const sliderStep = computed(() =>
  isSmooth.value && isDragging.value ? 1 : SLIDER_STEP_MINUTES,
);
// The text field's padding, so the sizer matches it; the spinner widens its right side.
const sizerPadding = computed(() => {
  const md = props.size === "md";
  return [
    md ? "pl-2.5" : "pl-2",
    props.loading ? (md ? "pr-9" : "pr-8") : md ? "pr-2.5" : "pr-2",
  ];
});

function setModel(hours: number) {
  if (hours !== props.modelValue) emit("update:modelValue", hours);
}

function onSliderChange(values: number[] | undefined) {
  const minutes = values?.[0] ?? 0;
  if (isSmooth.value && isDragging.value) {
    dragValue.value = minutes;
    return;
  }
  emit("update:modelValue", minutes / 60);
}

function startDrag() {
  if (props.disabled || isDragging.value) return;
  isDragging.value = true;
  emit("dragging", true);
}

// reka-ui's `valueCommit` only fires when the value changed, so a press without
// movement would leave `isDragging` stuck; end the drag on the pointer itself.
function endDrag() {
  if (!isDragging.value) return;
  if (isSmooth.value && dragValue.value !== null) {
    const hours = getSliderHours(dragValue.value, props.snap, maxHours.value);
    dragValue.value = null;
    setModel(hours);
  }
  isDragging.value = false;
  emit("dragging", false);
}

function onFocus(event: FocusEvent) {
  draftValue.value = floatToTime(props.modelValue);
  dragValue.value = null;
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
  dragValue.value = null;
  setModel(hours);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") {
    (event.target as HTMLInputElement).blur();
  } else if (event.key === "Escape") {
    event.preventDefault();
    draftValue.value = null;
    dragValue.value = null;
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
      <!-- frappe-ui's thumb rings on hover only and has no data-slot; ring it on keyboard focus too. -->
      <Slider
        class="min-w-0 flex-1 [&_[role=slider]:focus-visible]:ring-[6px]"
        :model-value="[sliderMinutes]"
        :min="0"
        :max="maxMinutes"
        :step="sliderStep"
        :disabled="disabled"
        :aria-label="label || 'Duration'"
        :aria-valuetext="formatHoursBalance(previewHours)"
        :aria-invalid="error ? true : undefined"
        @update:model-value="onSliderChange"
        @pointerdown.capture="startDrag"
        @pointerup="endDrag"
        @pointercancel="endDrag"
      />
      <div class="grid shrink-0">
        <span
          aria-hidden="true"
          class="invisible col-start-1 row-start-1 h-0 whitespace-nowrap border border-transparent text-base tabular-nums"
          :class="sizerPadding"
        >
          00:00
        </span>
        <TextInput
          :id="inputId"
          class="col-start-1 row-start-1 w-0 min-w-full [&_[data-slot=control]]:tabular-nums"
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
