import { effectScope, nextTick, ref, type WritableComputedRef } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedSearch } from "./useDebouncedSearch";

describe("useDebouncedSearch", () => {
  const source = ref("");
  let commit: ReturnType<typeof vi.fn<(search: string) => void>>;
  let search: WritableComputedRef<string, string | number>;
  let stop: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    source.value = "";
    commit = vi.fn((value: string) => {
      source.value = value;
    });
    const scope = effectScope();
    scope.run(() => {
      search = useDebouncedSearch(source, commit);
    });
    stop = () => scope.stop();
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it("starts from the source", () => {
    source.value = "plan";
    const scope = effectScope();
    const started = scope.run(() => useDebouncedSearch(source, commit));
    expect(started?.value).toBe("plan");
    scope.stop();
  });

  it("shows typed text at once and commits it after the pause", () => {
    search.value = "a";
    vi.advanceTimersByTime(300);
    search.value = "ab";
    expect(search.value).toBe("ab");
    vi.advanceTimersByTime(399);
    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(commit).toHaveBeenCalledExactlyOnceWith("ab");
  });

  it("doesn't commit text that matches the source", () => {
    search.value = "a";
    search.value = "";
    vi.advanceTimersByTime(400);
    expect(commit).not.toHaveBeenCalled();
  });

  it("follows a source change and drops the pending commit", async () => {
    search.value = "ab";
    vi.advanceTimersByTime(400);
    await nextTick();
    search.value = "abc";

    source.value = "";
    await nextTick();
    expect(search.value).toBe("");
    vi.advanceTimersByTime(400);
    expect(commit).toHaveBeenCalledExactlyOnceWith("ab");
    expect(source.value).toBe("");
  });

  it("drops the pending commit when its scope stops", () => {
    search.value = "ab";
    stop();
    vi.advanceTimersByTime(400);
    expect(commit).not.toHaveBeenCalled();
  });
});
