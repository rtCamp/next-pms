import { onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import type { ComponentPublicInstance } from "vue";

const CONTROLS = "button, a, input, textarea, select, [role='menuitem']";

/**
 * Toggles a row on a click outside its controls. Given a click handler, ListRow
 * renders a `<button>`, which can't hold the chevron, so this listens on its element.
 */
export function useRowClickToggle(refName: string, toggle: () => void) {
  const row = useTemplateRef<ComponentPublicInstance>(refName);
  const onClick = (event: MouseEvent) => {
    if ((event.target as Element).closest(CONTROLS)) return;
    toggle();
  };
  onMounted(() => row.value?.$el.addEventListener("click", onClick));
  onBeforeUnmount(() => row.value?.$el.removeEventListener("click", onClick));
}
