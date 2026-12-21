import { describe, expect, it } from "vitest";
import { createStalePageQueue } from "./stalePages";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

describe("createStalePageQueue", () => {
  it("reloads a marked page once", async () => {
    const reloaded: string[] = [];
    const queue = createStalePageQueue(async (date) => {
      reloaded.push(date);
    });
    queue.mark("2026-12-14");
    await Promise.resolve();
    expect(reloaded).toEqual(["2026-12-14"]);
  });

  it("folds a burst during a reload into one more reload", async () => {
    const reloaded: string[] = [];
    const gates = [deferred(), deferred()];
    const queue = createStalePageQueue(async (date) => {
      const gate = gates[reloaded.length];
      reloaded.push(date);
      await gate?.promise;
    });
    queue.mark("2026-12-14");
    queue.mark("2026-12-14");
    queue.mark("2026-12-14");
    queue.mark("2026-12-14");
    expect(reloaded).toEqual(["2026-12-14"]);
    gates[0].resolve();
    await gates[0].promise;
    await new Promise((done) => setTimeout(done));
    expect(reloaded).toEqual(["2026-12-14", "2026-12-14"]);
    gates[1].resolve();
    await new Promise((done) => setTimeout(done));
    expect(reloaded).toEqual(["2026-12-14", "2026-12-14"]);
  });

  it("reloads different pages one after another", async () => {
    const reloaded: string[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    const queue = createStalePageQueue(async (date) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      reloaded.push(date);
      await new Promise((done) => setTimeout(done));
      inFlight--;
    });
    queue.mark("2026-12-14");
    queue.mark("2026-11-16");
    await new Promise((done) => setTimeout(done, 20));
    expect(reloaded).toEqual(["2026-12-14", "2026-11-16"]);
    expect(maxInFlight).toBe(1);
  });

  it("drops queued pages on clear", async () => {
    const reloaded: string[] = [];
    const gate = deferred();
    const queue = createStalePageQueue(async (date) => {
      reloaded.push(date);
      await gate.promise;
    });
    queue.mark("2026-12-14");
    queue.mark("2026-11-16");
    queue.clear();
    gate.resolve();
    await new Promise((done) => setTimeout(done));
    expect(reloaded).toEqual(["2026-12-14"]);
  });

  it("keeps going after a reload throws", async () => {
    const reloaded: string[] = [];
    const queue = createStalePageQueue(async (date) => {
      reloaded.push(date);
      if (reloaded.length === 1) throw new Error("network");
    });
    queue.mark("2026-12-14");
    await new Promise((done) => setTimeout(done));
    queue.mark("2026-11-16");
    await new Promise((done) => setTimeout(done));
    expect(reloaded).toEqual(["2026-12-14", "2026-11-16"]);
  });
});
