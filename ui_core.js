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
      onClick(button, event);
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

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function currentVideoTime(container) {
    let best = 0;
    const root = container || document;
    for (const video of root.querySelectorAll("video")) {
      const time = Number(video && video.currentTime) || 0;
      if (time > best) best = time;
    }
    return best;
  }

  // Orchestrates the inspiration flow for a post:
  // - Image-only posts save immediately without the panel (original default).
  // - Posts with video/GIF save immediately to the default inspiration folder
  //   (button turns into the cat + corner cat right away), then the panel
  //   opens as a 3-second "name and organize" step. Organizing applies the
  //   note/category to the just-saved items; timeout keeps the default save;
  //   cancel deletes it.
  async function startInspiration(payload, button, container, event) {
    const media = Array.isArray(payload.media) ? payload.media : [];
    const hasMotion = media.some((item) => item && (item.kind === "video" || item.kind === "gif"));
    const safe = (task) => task().catch((error) => {
      toast(error && error.message ? error.message : "Could not update the saved media", false);
    });
    if (!hasMotion) {
      // Image-only posts keep the original default behavior (no panel, no
      // folders) but support an undo toggle: once saved, the button turns into
      // the cat; clicking it again deletes that save and flips it back. No
      // time limit — the button state itself drives the behavior.
      if (button.dataset && button.dataset.pendingWebsite) {
        const website = button.dataset.pendingWebsite;
        delete button.dataset.pendingWebsite;
        setButtonState(button, "");
        safe(() => discardByWebsite(website));
        return;
      }
      const result = await sendToEagle(payload, button);
      if (!result || !result.ok) return;
      if (button.dataset) button.dataset.pendingWebsite = payload.website || "";
      return;
    }
    const time = formatTime(currentVideoTime(container));
    const result = await sendToEagle({
      ...payload,
      inspiration: true,
      time,
      note: time,
      category: "auto"
    }, button);
    if (!result || !result.token) return;
    const settings = await chrome.storage.sync.get({ inspirationCategories: [] });

    // Clicking the Eagle button again while the panel is open cancels the
    // save (same as the 取消 button): deletes the item, flips the cat back.
    let panelControl = null;
    let buttonCancelHandler = null;
    const detach = () => {
      if (buttonCancelHandler) button.removeEventListener("click", buttonCancelHandler, true);
      buttonCancelHandler = null;
    };

    panelControl = showInspirationPanel({
      x: event && event.clientX,
      y: event && event.clientY,
      initialNote: time,
      categories: settings.inspirationCategories,
      onClosed: detach,
      onSubmit: (note, category) => safe(() => inspirationUpdate(result.token, note, category, media)),
      onCancel: () => {
        // Undo the save: delete the item and flip the button back to the
        // empty outline cat.
        setButtonState(button, "");
        safe(() => inspirationDiscard(result.token));
      },
      onTimeout: () => safe(() => inspirationFinalize(result.token, time, payload.platform, true))
    });

    buttonCancelHandler = (event) => {
      event.preventDefault();
      event.stopPropagation();
      detach();
      panelControl && panelControl.close();
    };
    button.addEventListener("click", buttonCancelHandler, true);
  }

  // Sends an archive message for the given payload and reflects the result on
  // the clicked button (busy/done/error + toast + cat animation). Resolves
  // with the worker's result (which includes the locate token for
  // inspiration saves).
  async function sendToEagle(payload, button) {
    setButtonState(button, "busy");
    try {
      const result = await chrome.runtime.sendMessage({ type: "archive-post", payload });
      if (!result || !result.ok) throw new Error(result && result.message || "Could not save this media");
      if (result.queued) {
        setButtonState(button, "error");
        toast("Eagle is unavailable. The import has been queued", false);
      } else {
        setButtonState(button, "done");
        celebrate();
        toast("Saved to Eagle" + (result.count > 1 ? " · " + result.count + " items" : ""), true);
      }
      return result;
    } catch (error) {
      setButtonState(button, "error");
      toast(error && error.message ? error.message : "Could not save this media", false);
      return null;
    }
  }

  // Inspiration quick-capture panel.
  // A translucent card appears near the cursor with a note field (pre-filled
  // with the current video time) and the category buttons laid out flat.
  // The media is saved immediately when the Eagle button is clicked; this
  // panel is the "name and organize" step. There is no visible countdown: if
  // the user does not interact at all, `onTimeout` fires and the panel closes
  // silently, keeping the default save. Typing or picking a category disables
  // the silent timeout; saving then requires the explicit 确认 button (Enter).
  // Esc / 取消 calls `onCancel`.
  function showInspirationPanel(options) {
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 3000;
    const categories = Array.isArray(options.categories) ? options.categories : [];
    let submitted = false;
    let interacted = false;
    let activeCat = "auto";
    let timer = null;

    const panel = document.createElement("div");
    panel.className = "x-eagle-inspiration";
    panel.setAttribute("role", "dialog");
    panel.innerHTML =
      '<input class="x-eagle-inspiration-note" type="text" autocomplete="off" maxlength="220" ' +
      'placeholder="手法 @ 时间点 · 为什么好" aria-label="吸引你的点（可选）">' +
      '<div class="x-eagle-inspiration-grid">' +
      '<button type="button" class="x-eagle-inspiration-cat active" data-cat="auto">自动分类</button>' +
      categories.map((cat) => {
        const name = String(cat && cat.name || "").trim();
        return name ? '<button type="button" class="x-eagle-inspiration-cat" data-cat="' +
          escapeHtml(name) + '">' + escapeHtml(name) + "</button>" : "";
      }).join("") +
      "</div>" +
      '<div class="x-eagle-inspiration-actions">' +
      '<button type="button" class="x-eagle-inspiration-cancel" data-action="cancel">取消</button>' +
      '<button type="button" class="x-eagle-inspiration-ok" data-action="confirm">确认</button>' +
      "</div>";
    document.documentElement.appendChild(panel);

    const input = panel.querySelector(".x-eagle-inspiration-note");
    input.value = String(options.initialNote || "");
    input.focus();
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (_error) {}

    function position() {
      const rect = panel.getBoundingClientRect();
      const gap = 14;
      let left = Number(options.x) + gap;
      let top = Number(options.y) + gap;
      if (left + rect.width > window.innerWidth - gap) left = window.innerWidth - rect.width - gap;
      if (top + rect.height > window.innerHeight - gap) top = window.innerHeight - rect.height - gap;
      panel.style.left = Math.max(gap, left) + "px";
      panel.style.top = Math.max(gap, top) + "px";
    }

    function close(silent) {
      if (submitted) return;
      submitted = true;
      if (timer) clearTimeout(timer);
      panel.remove();
      options.onClosed && options.onClosed();
      silent && options.onTimeout && options.onTimeout();
    }

    function finish(note, category) {
      if (submitted) return;
      submitted = true;
      if (timer) clearTimeout(timer);
      panel.remove();
      options.onClosed && options.onClosed();
      options.onSubmit && options.onSubmit(String(note || ""), String(category || ""));
    }

    function cancel() {
      if (submitted) return;
      submitted = true;
      if (timer) clearTimeout(timer);
      panel.remove();
      options.onClosed && options.onClosed();
      options.onCancel && options.onCancel();
    }

    function pauseTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function resumeTimer() {
      if (submitted || timer || interacted) return;
      timer = setTimeout(() => close(true), timeoutMs);
    }

    function selectCategory(button) {
      const cat = button && button.dataset && button.dataset.cat ? button.dataset.cat : "auto";
      activeCat = cat;
      for (const item of panel.querySelectorAll(".x-eagle-inspiration-cat")) {
        item.classList.toggle("active", item === button);
      }
    }

    input.addEventListener("input", () => {
      interacted = true;
      pauseTimer();
    });
    panel.addEventListener("mouseenter", pauseTimer);
    panel.addEventListener("mouseleave", resumeTimer);
    panel.addEventListener("click", (event) => {
      const target = event.target && event.target.closest ? event.target.closest("button") : null;
      if (!target) return;
      if (target.classList.contains("x-eagle-inspiration-cat")) {
        interacted = true;
        pauseTimer();
        selectCategory(target);
        return;
      }
      if (target.dataset && target.dataset.action === "confirm") {
        finish(input.value, activeCat);
        return;
      }
      if (target.dataset && target.dataset.action === "cancel") {
        cancel();
      }
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      } else if (event.key === "Enter") {
        event.preventDefault();
        finish(input.value, activeCat);
      }
    });

    // Silent fallback: no interaction at all within the window -> keep the
    // default save and close. Moving the mouse into the panel pauses the
    // countdown; leaving it resumes a fresh one until the user interacts.
    resumeTimer();
    requestAnimationFrame(position);
    return { close: cancel };
  }

  async function inspirationMessage(type, payload) {
    const result = await chrome.runtime.sendMessage({ type, payload });
    if (!result || !result.ok) throw new Error(result && result.message || "Could not update the saved media");
    return result;
  }

  // Apply the user's note and chosen category to the items that were just
  // saved (located by `token`).
  async function inspirationUpdate(token, note, category, media) {
    return inspirationMessage("inspiration-update", { token, note, category, media });
  }

  // The user cancelled: delete the items that were just saved.
  async function inspirationDiscard(token) {
    return inspirationMessage("inspiration-discard", { token });
  }

  // Image undo toggle: delete the most recent item with this source website.
  async function discardByWebsite(website) {
    return inspirationMessage("inspiration-discard-website", { website });
  }

  // Silent timeout (or image undo-window end): keep the save, restore the
  // annotation from the locate token to its real content.
  async function inspirationFinalize(token, note, platform, inspiration) {
    return inspirationMessage("inspiration-finalize", { token, note, platform, inspiration: inspiration === true });
  }

  root.XEagleUI = {
    CAT_ICON,
    celebrate,
    createButton,
    createIconButton,
    currentVideoTime,
    discardByWebsite,
    escapeHtml,
    formatTime,
    inspirationDiscard,
    inspirationFinalize,
    inspirationUpdate,
    sendToEagle,
    setButtonState,
    showInspirationPanel,
    startInspiration,
    toast
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
