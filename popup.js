async function savedFolderName() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("x-eagle-save-dir", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("dirs")) req.result.createObjectStore("dirs");
      };
      req.onsuccess = () => {
        const tx = req.result.transaction("dirs", "readonly");
        const get = tx.objectStore("dirs").get("main");
        get.onsuccess = () => resolve(get.result ? get.result.name : "");
        get.onerror = () => resolve("");
      };
      req.onerror = () => resolve("");
    } catch (_error) {
      resolve("");
    }
  });
}

async function refresh() {
  const [{ status }, eagle, settings] = await Promise.all([
    chrome.storage.local.get("status"),
    chrome.runtime.sendMessage({ type: "check-eagle" }),
    chrome.storage.sync.get({ downloadMode: "auto", saveLocation: "folder" })
  ]);
  const connection = document.getElementById("connection");
  connection.dataset.state = eagle.ok ? "connected" : "offline";
  let offlineText;
  if (!eagle.ok) {
    if (settings.downloadMode === "off") {
      offlineText = "Eagle off — saves will queue";
    } else if (settings.saveLocation === "ask") {
      offlineText = "Eagle off — you'll be asked where to save";
    } else {
      const dirName = await savedFolderName();
      offlineText = dirName
        ? "Eagle off — saving to “" + dirName + "”"
        : "Eagle off — saving to Downloads";
    }
  }
  document.getElementById("eagle").textContent = eagle.ok ? "Eagle connected" : offlineText;
  document.getElementById("retry").hidden = eagle.ok && status?.ok !== false;
}

document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.getElementById("retry").addEventListener("click", async () => {
  const button = document.getElementById("retry");
  button.disabled = true;
  button.textContent = "Checking…";
  await chrome.runtime.sendMessage({ type: "retry-now" });
  await refresh();
  button.disabled = false;
  button.textContent = "Try again";
});

// --- One-click pet change (Upload & AI cut) ----------------------------------
const petPreview = document.getElementById("popupPetPreview");
const petUpload = document.getElementById("popupPetUpload");
const petReset = document.getElementById("popupPetReset");
const petNote = document.getElementById("popupPetNote");
const petFile = document.getElementById("popupPetFile");

const PET_KEYS = [
  "petImageLarge", "petImageSmall",
  "petCutoutLarge", "petCutoutSmall", "petSilhouettes"
];

function refreshPetUI() {
  chrome.storage.local.get({ petCutoutLarge: "", petImageLarge: "" }).then(({ petCutoutLarge, petImageLarge }) => {
    const pet = petCutoutLarge || petImageLarge;
    if (pet) {
      petPreview.src = pet;
      petPreview.classList.add("pet");
      petReset.hidden = false;
    } else {
      petPreview.src = "assets/cat-success.png";
      petPreview.classList.remove("pet");
      petReset.hidden = true;
    }
    // Keep the tilted business card in sync too.
    const card = document.querySelector(".popup-business-card img");
    if (card) {
      if (pet) {
        card.src = pet;
        card.classList.add("pet");
      } else {
        card.src = "assets/cat-success.png";
        card.classList.remove("pet");
      }
    }
  });
}

function setPetNote(message, error) {
  petNote.textContent = message;
  petNote.classList.toggle("error", !!error);
}

async function playPetRain() {
  try {
    await chrome.runtime.sendMessage({ type: "play-cat-rain" });
  } catch (_error) {}
}

function loadBitmap(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ source: img, w: img.naturalWidth, h: img.naturalHeight, objectUrl });
    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Couldn't read that image")); };
    img.src = objectUrl;
  });
}

async function onPetFile(file) {
  if (!file) return;
  if (!/^image\//.test(file.type || "")) { setPetNote("Please choose an image file", true); return; }
  if (file.size > 20 * 1024 * 1024) { setPetNote("That image is too large (max 20 MB)", true); return; }
  petUpload.disabled = true;
  setPetNote("AI cut in progress… (first use downloads the ~4.5 MB model)");
  try {
    const { source, w, h, objectUrl } = await loadBitmap(file);
    const assets = await PetCore.buildCutoutAssets(source, w, h);
    URL.revokeObjectURL(objectUrl);
    await chrome.storage.local.set({
      petCutoutLarge: assets.cutoutLarge,
      petCutoutSmall: assets.cutoutSmall,
      petSilhouettes: assets.silhouettes,
      petImageLarge: assets.cutoutLarge,
      petImageSmall: assets.cutoutSmall
    });
    setPetNote("Pet updated — it's live on every open page.");
    // Full-screen cat rain on the active tab, anywhere (content script or
    // injected rain player).
    await playPetRain();
    refreshPetUI();
  } catch (error) {
    setPetNote(error && error.message ? error.message : "Couldn't process that image", true);
  } finally {
    petUpload.disabled = false;
  }
}

petUpload.addEventListener("click", () => petFile.click());
petFile.addEventListener("change", () => {
  onPetFile(petFile.files && petFile.files[0]);
  petFile.value = "";
});
petReset.addEventListener("click", async () => {
  await chrome.storage.local.remove(PET_KEYS);
  setPetNote("Default cat restored.");
  refreshPetUI();
  await playPetRain();
});

refreshPetUI();
refresh();
