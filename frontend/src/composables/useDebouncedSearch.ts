import {
  computed,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from "vue";

const SEARCH_DEBOUNCE_MS = 400;

/**
 * A search box's text as a `v-model`: `commit` gets it once typing pauses, and a change
 * to `source` from elsewhere (a "Clear all", a saved view) replaces it and drops the
 * pending commit. Use it rather than TextInput's `debounce`, which re-emits the typed
 * text after the pause and again on blur, undoing a clear made in the meantime.
 */
export function useDebouncedSearch(
  source: MaybeRefOrGetter<string>,
  commit: (search: string) => void,
) {
  const text = ref(toValue(source));
  let timer: ReturnType<typeof setTimeout> | undefined;

  watch(
    () => toValue(source),
    (value) => {
      clearTimeout(timer);
      text.value = value;
    },
  );
  onScopeDispose(() => clearTimeout(timer));

  return computed({
    get: () => text.value,
    set: (value: string | number) => {
      text.value = String(value);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (text.value !== toValue(source)) commit(text.value);
      }, SEARCH_DEBOUNCE_MS);
    },
  });
}
