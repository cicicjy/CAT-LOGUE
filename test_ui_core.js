const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

function makeClassList(el) {
  const set = new Set();
  return {
    add(...names) { names.forEach((name) => set.add(name)); el.className = Array.from(set).join(" "); },
    remove(...names) { names.forEach((name) => set.delete(name)); el.className = Array.from(set).join(" "); },
    toggle(name, force) {
      const on = force === undefined ? !set.has(name) : !!force;
      if (on) set.add(name); else set.delete(name);
      el.className = Array.from(set).join(" ");
      return on;
    }
  };
}

function createElement(tag) {
  const el = {
    tagName: String(tag || "div").toUpperCase(),
    attributes: {},
    children: [],
    dataset: {},
    disabled: false,
    hidden: false,
    src: "",
    alt: "",
    id: "",
    style: {},
    addEventListener() {},
    remove() {},
    appendChild(child) { this.children.push(child); return child; },
    setAttribute(name, value) { this.attributes[name] = value; },
    querySelector(selector) {
      for (const child of this.children) {
        if (child.tagName === "SVG" && selector === "svg") return child;
        if (child.tagName === "IMG" && selector === "img.catlogue-icon-silhouette") return child;
        if (child.tagName === "IMG" && selector === "img.catlogue-icon-real") return child;
        if (child.tagName === "SPAN" && selector === ".catlogue-icon-outline") return child;
      }
      return null;
    }
  };
  Object.defineProperty(el, "innerHTML", {
    get() { return this._innerHTML || ""; },
    set(value) {
      this._innerHTML = value;
      this.children = String(value).includes("<svg")
        ? [{
            tagName: "SVG",
            className: (String(value).match(/class="([^"]*)"/) || [""])[1] || "",
            style: {},
            children: [],
            classList: { add() {}, remove() {}, toggle() {} },
            querySelector() { return null; }
          }]
        : [];
    }
  });
  el.className = "";
  el.classList = makeClassList(el);
  return el;
}

const storageListeners = [];
const storageData = new Map();
const sandbox = {
  chrome: {
    runtime: {
      id: "test-extension",
      getURL() {
        throw new Error("Extension context invalidated.");
      }
    },
    storage: {
      local: {
        async get(query) {
          const out = {};
          for (const [key, fallback] of Object.entries(query || {})) out[key] = storageData.has(key) ? storageData.get(key) : fallback;
          return out;
        },
        async set(values) {
          for (const [key, value] of Object.entries(values)) storageData.set(key, value);
        }
      },
      onChanged: { addListener(listener) { storageListeners.push(listener); } }
    }
  },
  clearTimeout() {},
  document: {
    createElement,
    documentElement: { appendChild() {}, querySelector() { return null; } },
    getElementById() { return null; },
    querySelectorAll() { return []; }
  },
  setTimeout() {}
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(require.resolve("./ui_core.js"), "utf8"), sandbox);

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

function fireChange() {
  storageListeners.forEach((listener) => listener({ petIconStyle: { newValue: storageData.get("petIconStyle") } }, "local"));
}

(async () => {
  // Baseline: no pet -> cat outline stays, no silhouette.
  assert.doesNotThrow(() => sandbox.CatlogueUI.celebrate());
  const button = sandbox.CatlogueUI.createIconButton(() => {}, "catlogue-x");
  assert.equal(button.disabled, true);
  assert.equal(button.children.length, 2, "outline + real image");
  await tick();
  const outline = button.children[0];
  assert.equal(outline.children.length, 2, "svg + silhouette inside outline");
  assert.equal(outline.children[1].hidden, true, "no silhouette without a pet");

  // Pet + style=cutout (default): platform silhouette shown, svg hidden.
  storageData.set("petCutoutSmall", "data:image/png;base64,AAAA");
  storageData.set("petCutoutLarge", "data:image/png;base64,BBBB");
  storageData.set("petSilhouettes", { x: "data:image/png;base64,SILX", instagram: "data:image/png;base64,SILI", xiaohongshu: "data:image/png;base64,SILH" });
  storageData.set("petIconStyle", "cutout");
  fireChange();
  await tick();
  const cutButton = sandbox.CatlogueUI.createIconButton(() => {}, "catlogue-x");
  await tick();
  const cutOutline = cutButton.children[0];
  const cutSil = cutOutline.querySelector("img.catlogue-icon-silhouette");
  assert.equal(cutSil.src, "data:image/png;base64,SILX");
  assert.equal(cutSil.hidden, false);
  assert.equal(cutOutline.querySelector("svg").style.display, "none", "svg hidden for cutout style");

  // style=default: built-in cat svg shown, silhouette hidden.
  storageData.set("petIconStyle", "default");
  fireChange();
  await tick();
  const defButton = sandbox.CatlogueUI.createIconButton(() => {}, "catlogue-x");
  await tick();
  const defSvg = defButton.children[0].querySelector("svg");
  assert.notEqual(defSvg.style.display, "none", "default cat svg visible");
  assert.equal(defButton.children[0].querySelector("img.catlogue-icon-silhouette").hidden, true, "silhouette hidden for default style");

  // legacy "cat"/"dog" values also fall back to the default cat.
  for (const legacy of ["cat", "dog"]) {
    storageData.set("petIconStyle", legacy);
    fireChange();
    await tick();
    const legacyButton = sandbox.CatlogueUI.createIconButton(() => {}, "catlogue-x");
    await tick();
    assert.equal(legacyButton.children[0].querySelector("svg").style.display, "", legacy + " -> default cat");
    assert.equal(legacyButton.children[0].querySelector("img.catlogue-icon-silhouette").hidden, true, legacy + " hides silhouette");
  }

  // Unset style -> defaults to the pet cutout outline.
  storageData.delete("petIconStyle");
  fireChange();
  await tick();
  const unsetButton = sandbox.CatlogueUI.createIconButton(() => {}, "catlogue-x");
  await tick();
  assert.equal(unsetButton.children[0].querySelector("img.catlogue-icon-silhouette").hidden, false, "unset style -> cutout outline");

  // Real image still uses the cutout small.
  assert.equal(cutButton.children[1].src, "data:image/png;base64,AAAA");

  // celebrate() uses the large cutout.
  const appendedCats = [];
  sandbox.document.documentElement.appendChild = (el) => { appendedCats.push(el); };
  sandbox.CatlogueUI.celebrate();
  await tick();
  assert.equal(appendedCats[0].src, "data:image/png;base64,BBBB");

  // storage.onChanged refreshes already-injected buttons.
  const existingReal = { className: "catlogue-icon-real", src: "old", classList: { toggle() {} } };
  const existingSil = { className: "catlogue-icon-silhouette", src: "", hidden: true, classList: {} };
  const existingOutline = { className: "catlogue-icon-outline", children: [existingSil], querySelector: (sel) => (sel === "svg" ? null : sel === "img.catlogue-icon-silhouette" ? existingSil : null) };
  sandbox.document.querySelectorAll = () => [{
    className: "catlogue-save catlogue-icon-only catlogue-x",
    querySelector: (sel) => (sel === ".catlogue-icon-outline" ? existingOutline : sel === "img.catlogue-icon-silhouette" ? existingSil : sel === "img.catlogue-icon-real" ? existingReal : null)
  }];
  storageData.set("petIconStyle", "cutout");
  storageData.set("petCutoutSmall", "data:image/png;base64,CCCC");
  storageData.set("petSilhouettes", { x: "data:image/png;base64,SILX2", instagram: "SILI", xiaohongshu: "SILH" });
  fireChange();
  await tick();
  assert.equal(existingReal.src, "data:image/png;base64,CCCC");
  assert.equal(existingSil.src, "data:image/png;base64,SILX2");
  assert.equal(existingSil.hidden, false);

  // --- sendToEagle: download-mode branch ---
  const sentMessages = [];
  let sendResponse = { ok: true, count: 1, queued: 0, token: "" };
  sandbox.chrome.runtime.sendMessage = async (message) => {
    sentMessages.push(message);
    return sendResponse;
  };
  const toastEl = createElement("div");
  const originalGetElementById = sandbox.document.getElementById;
  sandbox.document.getElementById = (id) => (id === "catlogue-toast" ? toastEl : null);

  const dlPayload = { platform: "x", postId: "1999999999999999999", media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }] };
  const dlButton = sandbox.CatlogueUI.createIconButton(() => {}, "catlogue-x");

  // downloaded result -> done state + "Downloaded" toast.
  sendResponse = { ok: true, downloaded: true, count: 2, queued: 0, token: "" };
  await sandbox.CatlogueUI.sendToEagle(dlPayload, dlButton);
  assert.equal(dlButton.dataset.state, "done", "download success -> done");
  assert.equal(toastEl.textContent, "Downloaded · 2 items", "download toast text");
  assert.equal(toastEl.dataset.ok, "true", "download toast is a success");

  // failed downloads are surfaced in the same toast.
  sendResponse = { ok: true, downloaded: true, count: 1, queued: 2, token: "" };
  await sandbox.CatlogueUI.sendToEagle(dlPayload, dlButton);
  assert.equal(toastEl.textContent, "Downloaded · 2 failed", "failed count surfaced");

  // Normal Eagle success/queue wording is untouched.
  sendResponse = { ok: true, count: 1, queued: 0, token: "catlogue:locate:abc" };
  await sandbox.CatlogueUI.sendToEagle(dlPayload, dlButton);
  assert.equal(toastEl.textContent, "Saved to Eagle", "Eagle success toast unchanged");
  sendResponse = { ok: true, count: 0, queued: 1, token: "" };
  await sandbox.CatlogueUI.sendToEagle(dlPayload, dlButton);
  assert.equal(dlButton.dataset.state, "error", "queued -> error");
  assert.equal(toastEl.textContent, "Eagle is unavailable. The import has been queued", "queue toast unchanged");

  sandbox.document.getElementById = originalGetElementById;
  delete sandbox.chrome.runtime.sendMessage;

  assert.equal(sandbox.CatlogueUI.formatTime(0), "00:00");
  assert.equal(sandbox.CatlogueUI.formatTime(83), "01:23");

  console.log("ui core tests (pet styles default/cutout + legacy fallback): OK");
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
