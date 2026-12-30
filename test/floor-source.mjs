// Node 24. Execute the component's actual effect with controlled hook and map doubles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const source = await readFile(
  new URL("../app/components/floor-up-down-control.tsx", import.meta.url), "utf8",
);
const body = stripTypeScriptTypes(source)
  .replace(/^import .*;$/gm, "")
  .replace("export function FloorUpDownControl", "function FloorUpDownControl");

function element() {
  const node = new EventTarget();
  return Object.assign(node, {
    append(...buttons) { this.buttons = buttons; },
    remove() {}, setAttribute() {},
    click() { if (!this.disabled) this.dispatchEvent(new Event("click")); },
  });
}

async function mount(phase, start = 1) {
  const calls = [];
  let cleanup, control, buttons, load, resolve;
  let active = phase === "deferred" ? null : {};
  const map = {
    style: {},
    addControl(value) { control = value; buttons = value.onAdd().buttons; },
    removeControl(value) { value.onRemove(); control = null; },
    hasControl(value) { return value === control; },
    getSource() { return active; },
    once(name, fn) { load = fn; },
    off() { load = null; },
  };
  const pending = new Promise((done) => { resolve = done; });
  const indoorMapLayer = {
    id: "indoor-map",
    getAvailableFloors: () => pending,
    setFloorLevel: (v) => calls.push(["layer", v]),
  };
  let floor = start, owner = map;
  const useMapStore = (pick) => pick(useMapStore.getState());
  useMapStore.getState = () => ({ mapInstance: owner });
  const useFloorStore = () => useFloorStore.getState();
  useFloorStore.getState = () => ({
    currentFloor: floor,
    setCurrentFloor(v) {
      calls.push(["store", v]);
      floor = v;
      if (phase === "replace-source") active = {};
      if (phase === "remove-source") active = null;
      if (phase === "replace-map") owner = {};
      if (phase === "change-floor") floor = 7;
      if (phase === "dispose") cleanup();
    },
  });
  const context = {
    document: { createElement: element }, console, indoorMapLayer, AbortController,
    useMapStore, useFloorStore,
    useEffect: (fn) => { cleanup = fn(); },
  };
  runInNewContext(body + "\nFloorUpDownControl({ indoorMapLayer });", context);
  if (phase === "deferred") { active = {}; load(); }
  if (phase === "during") active = {};
  if (phase === "unmount") cleanup();
  resolve([2, -1, 0, 1]);
  await new Promise((done) => setImmediate(done));
  if (phase === "after") active = {};
  if (phase === "missing") active = null;
  if (phase === "before-floor") floor = 7;
  if (phase === "before-map") owner = {};
  return { buttons, calls, cleanup };
}

for (const phase of ["during", "after", "missing", "unmount"]) {
  test("stale control is inert: " + phase, async () => {
    const { buttons, calls, cleanup } = await mount(phase);
    buttons.forEach((b) => b.click());
    assert.deepEqual(calls, []);
    cleanup();
  });
}
for (const phase of ["live", "deferred"]) {
  for (const [index, target] of [[0, 2], [1, 0]]) {
    test(phase + " selects floor " + target, async () => {
      const { buttons, calls, cleanup } = await mount(phase);
      buttons[index].click();
      cleanup();
      buttons[index].click();
      assert.deepEqual(calls, [["store", target], ["layer", target]]);
    });
  }
}
test("the ground floor has no enabled descent", async () => {
  const { buttons, calls, cleanup } = await mount("live", 0);
  assert.equal(buttons[1].disabled, true);
  buttons[1].click();
  assert.deepEqual(calls, []);
  cleanup();
});

for (const phase of ["before-floor", "before-map", "replace-source", "remove-source",
                     "replace-map", "change-floor", "dispose"]) {
  for (const [index, target] of [[0, 2], [1, 0]]) {
    test(phase + " cancels stale selection of " + target, async () => {
      const { buttons, calls, cleanup } = await mount(phase);
      buttons[index].click();
      cleanup();
      assert.deepEqual(calls, phase.startsWith("before-") ? [] : [["store", target]]);
    });
  }
}
