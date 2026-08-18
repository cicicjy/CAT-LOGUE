const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

function createElement() {
  return {
    attributes: {},
    classList: { add() {}, remove() {} },
    dataset: {},
    disabled: false,
    addEventListener() {},
    remove() {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    }
  };
}

const sandbox = {
  chrome: {
    runtime: {
      id: "test-extension",
      getURL() {
        throw new Error("Extension context invalidated.");
      }
    }
  },
  clearTimeout() {},
  document: {
    createElement,
    documentElement: { appendChild() {} },
    getElementById() { return null; }
  },
  setTimeout() {}
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(require.resolve("./ui_core.js"), "utf8"), sandbox);

assert.doesNotThrow(() => sandbox.XEagleUI.celebrate());
const button = sandbox.XEagleUI.createIconButton(() => {});
assert.equal(button.disabled, true);
assert.equal(button.title, "Refresh this page to reconnect X-Eagle");
assert.doesNotMatch(button.innerHTML, /<img/);

assert.equal(sandbox.XEagleUI.formatTime(0), "00:00");
assert.equal(sandbox.XEagleUI.formatTime(3), "00:03");
assert.equal(sandbox.XEagleUI.formatTime(83), "01:23");
assert.equal(sandbox.XEagleUI.formatTime(3725), "62:05");
assert.equal(sandbox.XEagleUI.formatTime(-5), "00:00");

console.log("ui core tests: OK");
