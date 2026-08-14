(function (root) {
  "use strict";

  const CAT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.3 9.5 5 4.2c.1-.6.7-.8 1.2-.4l3.2 2.4c1.4-.5 3.1-.5 4.6.1l3.9-2.8c.5-.4 1.2-.1 1.2.6l.7 5.8c.7 1.2.9 2.7.6 4.2-.8 4-4 6.2-8.9 6-4.7-.1-8-2.9-8.1-6.8 0-1.4.2-2.7.9-3.8Z"/></svg>';

  function runtimeUrl(path) {
    try {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) return "";
      return chrome.runtime.getURL(path);
    } catch (_error) {
      return "";
    }
  }

  function toast(message, ok) {
    let element = document.getElementById("x-eagle-toast");
    if (!element) {
      element = document.createElement("div");
      element.id = "x-eagle-toast";
      document.documentElement.appendChild(element);
    }
    element.textContent = message;
    element.dataset.ok = ok ? "true" : "false";
    element.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("visible"), 2800);
  }

  function celebrate() {
    const previous = document.getElementById("x-eagle-success-cat");
    if (previous) previous.remove();
    const catUrl = runtimeUrl("assets/cat-success.png");
    if (!catUrl) return;
    const cat = document.createElement("img");
    cat.id = "x-eagle-success-cat";
    cat.src = catUrl;
    cat.alt = "";
    cat.setAttribute("aria-hidden", "true");
    document.documentElement.appendChild(cat);
    setTimeout(() => cat.remove(), 1500);
  }

  function setButtonState(button, state) {
    button.dataset.state = state;
    button.disabled = state === "busy";
  }

  function bindButton(button, onClick) {
    button.addEventListener("pointerdown", (event) => event.stopPropagation());
    button.addEventListener("mousedown", (event) => event.stopPropagation());
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick(button);
    });
    return button;
  }

  function createButton(onClick, extraClass = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "x-eagle-save" + (extraClass ? " " + extraClass : "");
    button.title = "Save all media to Eagle";
    button.setAttribute("aria-label", "Save all media to Eagle");
    button.innerHTML = CAT_ICON + "<span>Eagle</span>";
    return bindButton(button, onClick);
  }

  function createIconButton(onClick, extraClass = "") {
    const button = document.createElement("button");
    const catUrl = runtimeUrl("assets/cat-success.png");
    button.type = "button";
    button.className = "x-eagle-save x-eagle-icon-only" + (extraClass ? " " + extraClass : "");
    button.title = "Save all media to Eagle";
    button.setAttribute("aria-label", "Save all media to Eagle");
    button.innerHTML = '<span class="x-eagle-icon-outline">' + CAT_ICON + '</span>' +
      (catUrl ? '<img class="x-eagle-icon-real" src="' + catUrl + '" alt="">' : "");
    if (!catUrl) {
      button.disabled = true;
      button.title = "Refresh this page to reconnect X-Eagle";
      button.setAttribute("aria-label", "Refresh this page to reconnect X-Eagle");
    }
    return bindButton(button, onClick);
  }

  root.XEagleUI = { CAT_ICON, celebrate, createButton, createIconButton, setButtonState, toast };
})(typeof globalThis !== "undefined" ? globalThis : this);
