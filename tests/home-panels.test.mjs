import test from "node:test";
import assert from "node:assert/strict";
import { startHomePanels } from "../lib/home-panels.js";

function fixture() {
  const events = new Map(), queue = new Map();
  let nextFrame = 0;
  const node = () => ({
    attributes: new Map(),
    style: { values: new Map(),
      setProperty(key, value) { this.values.set(key, value); },
      removeProperty(key) { this.values.delete(key); } },
    setAttribute(key, value) { this.attributes.set(key, value); },
    removeAttribute(key) { this.attributes.delete(key); },
    toggleAttribute(key, force) { if (force) this.attributes.set(key, ""); else this.attributes.delete(key); },
  });
  const media = { mobile: { matches: false }, reduced: { matches: false } };
  for (const value of Object.values(media)) {
    value.addEventListener = (_, callback) => { value.change = callback; };
    value.removeEventListener = () => {};
  }
  const win = {
    scrollY: 0, innerHeight: 800, innerWidth: 1400,
    matchMedia: query => query.includes("reduce") ? media.reduced : media.mobile,
    requestAnimationFrame: callback => { const id = ++nextFrame; queue.set(id, callback); return id; },
    cancelAnimationFrame: id => queue.delete(id),
    getComputedStyle: () => ({ borderTopWidth: "0" }),
    addEventListener: (name, callback) => events.set(name, callback),
    removeEventListener: name => events.delete(name),
  };
  const root = node(), hero = node(), nav = node(), anchors = new Map();
  hero.getBoundingClientRect = () => ({ height: 800 });
  const data = [[800, 600], [1558, 1800], [3358, 900], [4258, 900]];
  const panels = data.map(([start, contentHeight], index) => {
    const surface = node(), tab = node(), spacer = node(), content = node();
    const id = "section-" + index;
    tab.getAttribute = () => "#" + id;
    tab.getBoundingClientRect = () => ({ height: 42 });
    content.getBoundingClientRect = () => ({ height: contentHeight });
    surface.querySelector = selector => selector === ".af-panel__tab" ? tab : { firstElementChild: content };
    surface.matches = selector => selector === ".af-panel";
    spacer.matches = selector => selector === ".af-panel-spacer";
    surface.nextElementSibling = spacer;
    anchors.set(id, { getBoundingClientRect: () => ({ top: start - win.scrollY }) });
    return { surface, tab, spacer, content };
  });
  root.children = panels.flatMap(panel => [panel.surface, panel.spacer]);
  root.querySelector = selector => selector.includes("hero") ? hero : nav;
  root.addEventListener = root.removeEventListener = () => {};
  globalThis.window = win;
  globalThis.document = { getElementById: id => anchors.get(id) };
  function flush() {
    while (queue.size) {
      const tasks = [...queue.values()]; queue.clear();
      for (const callback of tasks) callback();
    }
  }
  const stop = startHomePanels(root);
  return { root, panels, media, win, stop,
    scroll(y) { win.scrollY = y; events.get("scroll")(); flush(); },
    resize(height) { win.innerHeight = height; events.get("resize")(); flush(); },
    updateMedia(name, matches) { media[name].matches = matches; media[name].change(); flush(); },
  };
}

test("footer content stops at its last readable pixel during overscroll", () => {
  const f = fixture();
  try {
    f.scroll(9000);
    assert.equal(f.panels[3].surface.style.values.get("--af-panel-content-offset"), "-142px");
    assert.equal(f.panels[3].surface.attributes.has("data-af-covered"), false);
    assert.equal(f.panels[1].surface.style.values.get("--af-panel-content-offset"), "-1042px");
  } finally { f.stop(); }
});

test("covered hero and earlier content retire, then return when scrolling back", () => {
  const f = fixture();
  try {
    f.scroll(4500);
    assert.equal(f.root.attributes.has("data-af-hero-covered"), true);
    assert.equal(f.panels[2].surface.attributes.has("data-af-covered"), true);
    f.scroll(0);
    assert.equal(f.root.attributes.has("data-af-hero-covered"), false);
    for (const { surface } of f.panels) {
      assert.equal(surface.attributes.has("data-af-covered"), false);
      assert.equal(Number.parseFloat(surface.style.values.get("--af-panel-content-offset")), 0);
    }
  } finally { f.stop(); }
});

test("resizing at the footer recomputes reading bounds without spacer growth", () => {
  const f = fixture();
  try {
    f.scroll(4500);
    f.resize(1000);
    const footer = f.panels[3];
    assert.equal(Number.parseFloat(footer.surface.style.values.get("--af-panel-content-offset")), 0);
    assert.equal(footer.spacer.style.values.get("--af-panel-spacer-height"), "0px");
    f.resize(800); f.resize(800);
    assert.equal(footer.spacer.style.values.get("--af-panel-spacer-height"), "142px");
    assert.equal(footer.surface.style.values.get("--af-panel-content-offset"), "-142px");
  } finally { f.stop(); }
});

for (const mode of ["mobile", "reduced"]) {
  test(mode + " mode restores ordinary visible content", () => {
    const f = fixture();
    try {
      f.scroll(4500);
      f.updateMedia(mode, true);
      assert.equal(f.root.attributes.has("data-af-panels"), false);
      assert.equal(f.root.attributes.has("data-af-hero-covered"), false);
      for (const { surface, spacer } of f.panels) {
        assert.equal(surface.attributes.has("data-af-covered"), false);
        assert.equal(surface.style.values.has("--af-panel-content-offset"), false);
        assert.equal(spacer.style.values.has("--af-panel-spacer-height"), false);
      }
    } finally { f.stop(); }
  });
}

test("cleanup restores all covered content", () => {
  const f = fixture();
  f.scroll(4500); f.stop();
  assert.equal(f.root.attributes.has("data-af-hero-covered"), false);
  assert.equal(f.root.attributes.has("data-af-panels"), false);
  for (const { surface } of f.panels) assert.equal(surface.attributes.has("data-af-covered"), false);
});
