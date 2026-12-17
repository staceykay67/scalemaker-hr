import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import {
  PROGRESS_KEY,
  clearProgress,
  emptyRecord,
  loadProgress,
  saveProgress,
} from "@/lib/storage";

type StorageMock = {
  store: Map<string, string>;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

function mockLocalStorage(): StorageMock {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

describe("assessment draft storage", () => {
  let previousWindow: typeof globalThis.window | undefined;
  let storage: StorageMock;

  beforeEach(() => {
    previousWindow = globalThis.window;
    storage = mockLocalStorage();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: storage },
    });
  });

  afterEach(() => {
    if (previousWindow === undefined) {
      delete (globalThis as { window?: typeof window }).window;
    } else {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: previousWindow,
      });
    }
  });

  it("saves and restores in-progress answers under the versioned draft key", () => {
    const draft = emptyRecord();
    draft.step = 2;
    draft.likert.q1 = "agree";
    draft.contact.businessName = "Acme";
    saveProgress(draft);

    assert.equal(storage.store.has(PROGRESS_KEY), true);
    const loaded = loadProgress();
    assert.equal(loaded.step, 2);
    assert.equal(loaded.likert.q1, "agree");
    assert.equal(loaded.contact.businessName, "Acme");
  });

  it("migrates legacy progress into the versioned draft key", () => {
    const legacy = emptyRecord();
    legacy.step = 1;
    storage.setItem("smhr-assessment-progress-v2", JSON.stringify(legacy));

    const loaded = loadProgress();
    assert.equal(loaded.step, 1);
    assert.equal(storage.store.has(PROGRESS_KEY), true);
    assert.equal(storage.store.has("smhr-assessment-progress-v2"), false);
  });

  it("clears the draft on submit flow", () => {
    saveProgress(emptyRecord());
    assert.equal(storage.store.has(PROGRESS_KEY), true);
    clearProgress();
    assert.equal(storage.store.has(PROGRESS_KEY), false);
    assert.equal(loadProgress().step, 0);
  });

  it("does not throw when localStorage setItem fails", () => {
    storage.setItem = () => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
    assert.doesNotThrow(() => saveProgress(emptyRecord()));
  });
});