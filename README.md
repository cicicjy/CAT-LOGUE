# X-Eagle

An independent Chrome extension for batch-saving media from X, Instagram, and Xiaohongshu directly to a local Eagle library.

## English

X-Eagle adds a cat button to supported posts. One click sends every image or video in the current post to Eagle, preserves the original source URL, and places the items in Eagle's Unsorted area.

- Supports X posts, Instagram posts/Reels, and Xiaohongshu notes.
- Batch-saves all media in a post instead of only the currently visible asset.
- Uses the largest image and highest available MP4 exposed by the page.
- Does not use Chrome downloads or show a folder picker.
- Sends selected media only to Eagle running locally at `localhost:41595`.
- Keeps retry tasks locally when Eagle is unavailable.
- Requires the Eagle desktop app.

Save only media you own or have permission to archive. X-Eagle does not bypass logins, paywalls, DRM, or access controls. It is not affiliated with X, Instagram, Meta, Xiaohongshu, or Eagle.

See [PRIVACY.md](PRIVACY.md) for data handling and [STORE-LISTING.md](STORE-LISTING.md) for the Chrome Web Store draft. The project is released under the [MIT License](LICENSE).

## Installation for development

1. Open Chrome's extensions page and enable Developer mode.
2. Choose **Load unpacked**.
3. Select this entire `twitter-eagle-bridge` folder.
4. Keep Eagle open, then refresh the supported social page.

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

一个独立的本地 Chrome 扩展，不依赖 Media Harvest：在 X/Twitter、Instagram 和小红书帖子中点击猫头，将单帖全部媒体批量交给 Eagle 保存。

- 支持 X/Twitter 帖子、Instagram 帖子/Reels，以及小红书图文/视频笔记。
- 一次保存单帖中的全部图片或视频，而不是只保存当前画面。
- 图片优先选择原图或页面提供的最大尺寸。
- 视频优先选择可用的最高画质 MP4。
- 不经过 Chrome 下载，不产生本地下载副本，也不会弹出文件夹选择器。
- 自动导入 Eagle 的“未分类”，不会创建任何 Eagle 文件夹。
- 原推文链接写入 Eagle 的“网址”字段。
- 默认名称：`Untitled · Video/Image/GIF · 日期时间`。
- 多媒体帖子会追加 `1-4` 这样的序号。
- X、Instagram 和小红书的猫头都直接进入帖子操作栏；小红书浏览列表也可直接一键保存。
- Instagram 和小红书默认显示手绘线框猫头，顺利保存后原位变成真实猫脸。
- 顺利保存后，页面右上角还会闪现透明背景猫咪 1.5 秒。
- Eagle 没打开时会保留任务，每分钟重试。

## 更新安装

如果已经加载了旧版 `twitter-eagle-bridge` 文件夹：

1. 取消当前可能仍然打开的 Chrome“保存”对话框。
2. 打开 Chrome 的“管理扩展程序”页面。
3. 找到“X-Eagle”，点击“重新加载”。
4. 重新加载已打开的 X、Instagram 和小红书页面，并同意新增的网站访问权限。

如果是首次安装：打开开发者模式，点“加载已解压的扩展程序”，选择整个 `twitter-eagle-bridge` 文件夹。

## 使用

1. 保持 Eagle 打开。
2. 打开或重新加载 X、Instagram 或小红书页面。
3. 在帖子操作栏点击猫头；小红书浏览列表和详情页都可以直接操作。

看到右上角的猫咪，即表示 Eagle 已确认保存成功。整个过程不调用 Chrome 下载。

## 工作方式与隐私

扩展监听支持网站本身返回的帖子媒体字段，只提取当前帖子的公开媒体地址和帖子 ID；不会读取私信、密码或 Cookie。媒体网址只发送给本机 `http://localhost:41595` 的 Eagle，由 Eagle 下载并入库，不会上传到其他服务。

## 限制

刚更新扩展后，需要重新加载目标网站才能显示按钮并捕获媒体信息。Instagram 或小红书尚未加载完整帖子数据时，请打开帖子详情后再点击；极少数只有分段流、没有可用 MP4 的视频暂不支持。
