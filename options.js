const DEFAULT_SETTINGS = {
  namePrefix: "Untitled",
  tags: ["Unsorted"]
};

async function load() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  document.getElementById("namePrefix").value = settings.namePrefix;
  document.getElementById("tags").value = settings.tags.join(", ");
}

document.getElementById("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const tags = document.getElementById("tags").value
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  await chrome.storage.sync.set({
    namePrefix: document.getElementById("namePrefix").value.trim(),
    tags
  });
  const saved = document.getElementById("saved");
  saved.textContent = "Saved";
  setTimeout(() => { saved.textContent = ""; }, 1800);
});

load();
