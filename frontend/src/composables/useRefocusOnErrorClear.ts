import { nextTick, toValue, watch, type MaybeRefOrGetter } from "vue";

type Focusable = { focus: () => void; $el?: unknown };

/**
 * Keeps focus in an unlabelled frappe-ui `TextInput` when its error clears. `TextInput`
 * wraps the input in a div only while it has a label, description or error, so clearing
 * the error (usually on the keystroke that fixes it) remounts the input and drops focus.
 */
export function useRefocusOnErrorClear(
  input: MaybeRefOrGetter<Focusable | null | undefined>,
  error: MaybeRefOrGetter<unknown>,
) {
  watch(
    () => Boolean(toValue(error)),
    async (hasError, hadError) => {
      if (hasError || !hadError) return;
      // Runs before the re-render, while the old input still holds focus.
      const root = toValue(input)?.$el;
      if (!(root instanceof Element) || !root.contains(document.activeElement))
        return;
      await nextTick();
      toValue(input)?.focus();
    },
  );
}
