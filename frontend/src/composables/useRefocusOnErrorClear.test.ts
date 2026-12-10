import { effectScope, nextTick, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRefocusOnErrorClear } from "./useRefocusOnErrorClear";

describe("useRefocusOnErrorClear", () => {
  const error = ref("");
  let root: HTMLDivElement;
  let field: HTMLInputElement;
  let focus: ReturnType<typeof vi.fn<() => void>>;
  let stop: () => void;

  beforeEach(() => {
    error.value = "Must be at least 1.";
    root = document.createElement("div");
    field = document.createElement("input");
    root.append(field);
    document.body.append(root);
    focus = vi.fn<() => void>();
    const input = { $el: root, focus };
    const scope = effectScope();
    scope.run(() => useRefocusOnErrorClear(input, error));
    stop = () => scope.stop();
  });

  afterEach(() => {
    stop();
    root.remove();
  });

  it("refocuses the input when its error clears while it has focus", async () => {
    field.focus();
    error.value = "";
    await nextTick();
    await nextTick();
    expect(focus).toHaveBeenCalledOnce();
  });

  it("leaves focus alone when it is elsewhere", async () => {
    const other = document.createElement("button");
    document.body.append(other);
    other.focus();
    error.value = "";
    await nextTick();
    await nextTick();
    expect(focus).not.toHaveBeenCalled();
    other.remove();
  });

  it("does nothing when an error appears or changes", async () => {
    field.focus();
    error.value = "Another error";
    await nextTick();
    error.value = "";
    await nextTick();
    await nextTick();
    error.value = "Back again";
    await nextTick();
    await nextTick();
    expect(focus).toHaveBeenCalledOnce();
  });
});
