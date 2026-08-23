# X-Eagle

An independent Chrome extension for batch-saving media from X, Instagram, and Xiaohongshu/RedNote to a local Eagle library or, when Eagle is not running, to a local download destination.

## English

X-Eagle adds a cat button to supported posts. When Eagle is running, one click sends every image or video in the current post to Eagle, preserves the original source URL, and places the items in Eagle's Unsorted area. When Eagle is not running, X-Eagle follows the fallback selected in Settings: save to a chosen folder, ask where to save each time, or wait and import when Eagle returns.

- Supports X posts, Instagram posts/Reels, and Xiaohongshu/RedNote notes.
- Batch-saves all media in a post instead of only the currently visible asset.
- Uses the largest image and highest available MP4 exposed by the page.
- With Eagle running, sends selected media only to the local Eagle API at `localhost:41595`; no Chrome download or folder picker is involved.
- Without Eagle, can save media to a folder chosen once in Settings, open the system Save As dialog each time, or keep a local retry task until Eagle returns.
- If no folder has been chosen, or a saved folder permission is no longer available, downloads fall back to Chrome's Downloads folder under `X-Eagle/`.
- Eagle is optional for basic downloading and required only for direct library import, source-URL preservation, and the inspiration workflow.
- On video/GIF posts there is an **inspiration flow**: the Eagle button saves the media to Eagle's Unsorted area immediately, then opens a translucent panel pre-filled with the current playback time. Pick one of your recently-used Eagle folders to move the save there (a lazily-loaded "全部文件夹" tree is available too), type what caught your eye, or simply do nothing — it stays in Unsorted with the time as the note. No folder is ever created automatically.
- **Your own pet (v3.9)**: upload any photo in Settings, remove the background locally with **AI cut** (U2-Net segmentation, one click, soft edges) plus auto cut / magic wand / erase-restore brushes (or upload a transparent PNG), and your pet becomes the toolbar icon, the button's idle silhouette (platform-colored), the hover/success image, the success animation and the popup card. Processed and stored only on this device; the ~4.5 MB model downloads once on first use and is cached; restore the default cat anytime.

Save only media you own or have permission to archive. X-Eagle does not bypass logins, paywalls, DRM, or access controls. It is not affiliated with X, Instagram, Meta, Xiaohongshu, or Eagle.

See [PRIVACY.md](PRIVACY.md) for data handling and [STORE-LISTING.md](STORE-LISTING.md) for the Chrome Web Store draft. The project is released under the [MIT License](LICENSE).

## Installation for development

1. Open Chrome's extensions page and enable Developer mode.
2. Choose **Load unpacked**.
3. Select this entire `twitter-eagle-bridge` folder.
4. Refresh the supported social page. Keep Eagle open for direct library import, or configure the no-Eagle fallback in Settings.

## Tests

Run the local checks from the project directory:

```bash
node test_core.js
node test_ui_core.js
node test_media_core.js
node test_page_hook.js
node test_social_page_hook.js
node test_instagram_core.js
node test_xhs_core.js
node test_service_worker.js
```

## 中文说明

一个独立的本地 Chrome 扩展，不依赖 Media Harvest：在 X/Twitter、Instagram 和小红书/RedNote 帖子中点击猫头，Eagle 运行时将单帖全部媒体直接导入 Eagle；Eagle 未运行时，按设置下载到本地或等待 Eagle 恢复后导入。

- 支持 X/Twitter 帖子、Instagram 帖子/Reels，以及小红书/RedNote 图文/视频笔记。
- 一次保存单帖中的全部图片或视频，而不是只保存当前画面。
- 图片优先选择原图或页面提供的最大尺寸。
- 视频优先选择可用的最高画质 MP4。
- Eagle 运行时：通过本机 `localhost:41595` API 直接导入，不经过 Chrome 下载，不弹出文件夹选择器。
- Eagle 未运行时：可选“保存到指定文件夹”“每次询问保存位置”或“等待 Eagle”。
- 未选文件夹或已保存的文件夹权限失效时，会降级到 Chrome 下载文件夹的 `X-Eagle/` 子目录。
- 有 Eagle 时默认导入“未分类”，不会自动创建 Eagle 文件夹。
- 原推文链接写入 Eagle 的“网址”字段。
- 默认名称：`Untitled · Video/Image/GIF · 日期时间`；三平台的视频灵感模式使用「时间 + 描述」标题，例如输入 `01:23 匹配剪辑` 会得到 `01：23 · 匹配剪辑`（未输入描述时为 `01：23 · Video`；名字里的冒号用全角，因为 Eagle 会删掉英文冒号）。
- 多媒体帖子会追加 `1-4` 这样的序号。
- X、Instagram 和小红书的猫头都直接进入帖子操作栏；小红书浏览列表也可直接一键保存。
- Instagram 和小红书默认显示手绘线框猫头，顺利保存后原位变成真实猫脸。
- 顺利保存后，页面右上角还会闪现透明背景猫咪 1.5 秒。
- 只有在设置中选择“等待 Eagle”时，Eagle 未打开才会保留任务并每分钟重试。
- **自定义宠物（v3.7+ / v3.9 完整版）**：设置页上传任意照片，本地抠图（**AI cut 一键主体分割**，复杂背景/毛发软边也效果好；另有魔棒点背景清除、擦除/恢复笔刷、撤销，或直接上传透明 PNG），透明底的宠物会替换**所有**猫的位置：
  - 扩展工具栏图标（自动生成 16/32/48/128 四尺寸，带"大小"滑杆调到和其他插件图标视觉和谐）；
  - 帖子上按钮的**常驻剪影**（按平台配色：X 灰、Instagram 黑、小红书灰）；
  - 按钮点亮时的实体图、右上角成功动画、弹窗名片、设置页预览；
  - AI 模型约 4.5MB，首次使用从 CDN 下载一次并缓存本地（之后离线可用），推理也在本机完成；全部不上传，随时可恢复默认猫，已打开页面免刷新生效。

### 灵感模式（v3.8+，X / Instagram / 小红书通用）

在 X、Instagram 或小红书点击猫头（视频 / 动图帖）：

- **点击当下立即保存到 Eagle 的「未分类」**（不传文件夹、绝不自动新建文件夹），并出现猫头反馈（按钮变猫头 + 右上角闪现猫咪），同时弹出半透明面板作为 **3 秒"命名和整理"窗口**：
  - 输入框自动预填**当前播放时间**（`分:秒`），可自由修改；输入的内容写进 Eagle 标题与备注。
  - 面板展示 **Eagle 最近使用过的 6 个文件夹**（数据来自 Eagle 自己，你在 Eagle 里的保存/整理行为会自动更新这个列表）；点选一个 → 确认后素材**直接移动**进该文件夹。
  - 想找别的文件夹 → 点「全部文件夹」懒加载完整树，任意层级的文件夹都可选。
  - 什么都不做（3 秒）→ 面板静默消失，素材**留在未分类**，标题为时间点。
  - 「取消」/ `Esc` → **删除**刚保存的素材（不保留）。
  - 鼠标移入面板暂停倒计时，移出恢复；一旦输入或选文件夹，必须点「确认」。
- **纯图片帖子**：不弹面板，直接保存到未分类；保存后按钮变成实心猫头，**再点一次猫头 = 撤销**（删除刚保存的素材、猫头变回空壳），没有时间限制，再点又恢复保存（开关式）。
- 素材自动打上 `剪辑灵感` 标签；v3.8 起设置页不再有灵感文件夹/分类配置（旧配置升级时自动清除）。

## 更新安装

如果已经加载了旧版 `twitter-eagle-bridge` 文件夹：

1. 取消当前可能仍然打开的 Chrome“保存”对话框。
2. 打开 Chrome 的“管理扩展程序”页面。
3. 找到“X-Eagle”，点击“重新加载”。
4. 重新加载已打开的 X、Instagram 和小红书/RedNote 页面，并同意新增的网站访问权限。

如果是首次安装：打开开发者模式，点“加载已解压的扩展程序”，选择整个 `twitter-eagle-bridge` 文件夹。

## 使用

1. 如果要直接入库并保留来源 URL，保持 Eagle 打开；否则先在设置中选择无 Eagle 时的保存方式。
2. 打开或重新加载 X、Instagram 或小红书/RedNote 页面。
3. 在帖子操作栏点击猫头；小红书浏览列表和详情页都可以直接操作。

看到右上角的宠物头与成功提示，即表示媒体已导入 Eagle 或已按设置下载。无 Eagle 下载模式不会打开灵感整理面板。

## 工作方式与隐私

扩展监听支持网站本身返回的帖子媒体字段，只提取当前帖子的公开媒体地址和帖子 ID；不会读取私信、密码或 Cookie。Eagle 运行时，媒体网址只发送给本机 `http://localhost:41595` 的 Eagle；Eagle 未运行时，扩展仅按用户选择将媒体下载到本机。数据不会发送到开发者运营的服务器。

## 限制

刚更新扩展后，需要重新加载目标网站才能显示按钮并捕获媒体信息。Instagram 或小红书尚未加载完整帖子数据时，请打开帖子详情后再点击；极少数只有分段流、没有可用 MP4 的视频暂不支持。
