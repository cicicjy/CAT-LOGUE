const DEFAULT_SETTINGS = {
  namePrefix: "Untitled",
  tags: ["Unsorted"],
  inspirationFolder: "🎬创意视频",
  inspirationCategories: [
    { name: "字体效果", keywords: ["字体", "文字", "字效", "花字", "字幕", "标题", "typography", "title"] },
    { name: "转场效果", keywords: ["转场", "过渡", "切换", "匹配剪辑", "滑盖", "遮罩", "transition"] },
    { name: "图片效果", keywords: ["图片", "图像", "海报", "拼贴", "贴纸", "图形", "photo", "image"] },
    { name: "数据效果", keywords: ["数据", "图表", "可视化", "数字", "信息图", "data", "chart"] },
    { name: "调色效果", keywords: ["调色", "色调", "滤镜", "色彩", "胶片", "电影感", "color", "grade"] },
    { name: "音效效果", keywords: ["音效", "声音", "拟音", "配音", "音画", "sound", "sfx"] },
    { name: "运镜效果", keywords: ["运镜", "推拉", "摇移", "跟拍", "手持", "航拍", "camera"] }
  ]
};

function serializeCategories(categories) {
  return (Array.isArray(categories) ? categories : [])
    .map((category) => {
      const name = String(category && category.name || "").trim();
      const keywords = Array.isArray(category && category.keywords)
        ? category.keywords.map((keyword) => String(keyword).trim()).filter(Boolean)
        : [];
      return name ? name + ": " + keywords.join(", ") : "";
    })
    .filter(Boolean)
    .join("\n");
}

function parseCategories(value) {
  return String(value || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf(":");
      const name = (separator >= 0 ? line.slice(0, separator) : line).trim();
      const keywords = (separator >= 0 ? line.slice(separator + 1) : "")
        .split(/[,，]/)
        .map((keyword) => keyword.trim())
        .filter(Boolean);
      return { name, keywords };
    })
    .filter((category) => category.name);
}

async function load() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  document.getElementById("namePrefix").value = settings.namePrefix;
  document.getElementById("tags").value = settings.tags.join(", ");
  document.getElementById("inspirationFolder").value = settings.inspirationFolder;
  document.getElementById("inspirationCategories").value = serializeCategories(settings.inspirationCategories);
}

document.getElementById("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const tags = document.getElementById("tags").value
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  const inspirationFolder = document.getElementById("inspirationFolder").value.trim() || "创意视频";
  const inspirationCategories = parseCategories(document.getElementById("inspirationCategories").value);
  await chrome.storage.sync.set({
    namePrefix: document.getElementById("namePrefix").value.trim(),
    tags,
    inspirationFolder,
    inspirationCategories
  });
  const saved = document.getElementById("saved");
  saved.textContent = "Saved";
  setTimeout(() => { saved.textContent = ""; }, 1800);
});

load();
