async function refresh() {
  const [{ status }, eagle] = await Promise.all([
    chrome.storage.local.get("status"),
    chrome.runtime.sendMessage({ type: "check-eagle" })
  ]);
  const connection = document.getElementById("connection");
  connection.dataset.state = eagle.ok ? "connected" : "offline";
  document.getElementById("eagle").textContent = eagle.ok
    ? "Eagle connected"
    : "Open Eagle to connect";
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

refresh();
