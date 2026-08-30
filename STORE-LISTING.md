# Chrome Web Store Submission Copy — CAT·LOGUE 3.9.7

Use this file as the copy-and-paste source for the Chrome Web Store dashboard. It is intentionally concise to address the previous **Yellow Argon / excessive keywords** rejection. Do not add long lists of brand names, search terms or repeated feature phrases to the public description.

## Store listing

### Name

CAT·LOGUE

### Summary — 132 characters maximum

Save accessible post images and videos to a local media library or a folder on your computer.

### Detailed description

Build a personal catalogue from the posts worth keeping.

CAT·LOGUE adds a small cat-shaped archive button to supported social posts. Click once to save accessible images and videos from the selected post to a compatible desktop media library on the same computer, or to a local folder.

Features

• Saves all accessible images and videos from the post you select.
• Preserves the original source URL when importing into the desktop library.
• Lets you choose how local downloads behave when the desktop app is unavailable.
• Lets you replace the default cat with a pet photo processed on your device.

Privacy

Post data is processed only to perform the archive action you request. Preferences and optional pet assets remain in Chrome storage. There is no developer-operated analytics, advertising, account, tracking or upload server.

The extension does not bypass logins, paywalls, DRM or access controls. Save only media you own or have permission to archive. This is an independent extension and is not affiliated with the supported services or desktop app.

### Recommended category

Art & Design

### Homepage

https://github.com/cicicjy/CAT-LOGUE

### Support URL

https://github.com/cicicjy/CAT-LOGUE/issues

### Privacy policy URL

https://github.com/cicicjy/CAT-LOGUE/blob/main/PRIVACY.md

**Before submitting:** publish the included `PRIVACY.md` to the public repository so the URL above shows the August 30, 2026 revision.

## Simplified Chinese listing

### 简短说明

将帖子中可访问的图片和视频保存到本机素材库或电脑文件夹。

### 详细说明

把值得留下的帖子，变成你的个人素材目录。

CAT·LOGUE 会在支持的社交帖子上加入一个猫猫归档按钮。点击后，可将该帖子中当前可访问的图片和视频保存到同一台电脑上的兼容桌面素材库，也可保存到你选择的本地文件夹。

主要功能

• 保存所选帖子中当前可访问的图片和视频。
• 导入本机素材库时保留原帖链接。
• 桌面端不可用时，可自定义本地下载方式。
• 可以上传宠物照片替换默认猫猫头，图片在设备上处理。

帖子数据仅用于执行你主动发起的保存操作。设置与可选的宠物素材保留在 Chrome 存储中。本扩展没有由开发者运营的分析、广告、账号、追踪或上传服务器。

本扩展不会绕过登录、付费墙、DRM 或访问控制。请只保存你拥有或已获授权的内容。

## Privacy practices tab

### Single purpose

Archive accessible images and videos from a supported social post selected by the user to the desktop library on the same computer or to a user-selected local folder.

### Data categories

Select:

- **Website content:** temporarily processes post identifiers, text structure, media metadata and accessible media URLs required to identify the selected post's images and videos. It also processes a pet photo only when the user chooses one.

Do not select:

- Personally identifiable information
- Health information
- Financial and payment information
- Authentication information
- Personal communications
- Location
- Web history
- User activity

The response hooks are limited to public-post/timeline media response shapes and explicitly exclude direct-message endpoints. No message or inbox content is processed.

### Data usage

Select **App functionality** only.

### Limited Use certifications

Certify all of the following:

- Data is used only to provide or improve the disclosed media-archiving workflow.
- Data is not sold or transferred except where necessary to provide that workflow, comply with law, address security, or complete another transfer permitted by policy.
- Data is not used or transferred for personalized advertising, retargeting or interest-based advertising.
- Data is not used for creditworthiness or lending decisions.
- The developer does not allow humans to read user data except with specific consent for support, for security, to comply with law, or after aggregation and anonymization for a permitted internal operation.

### Remote code declaration

Answer **No**.

> All executable JavaScript and WebAssembly used by CAT·LOGUE are packaged inside the extension. The ONNX model used for optional background removal is also packaged locally. No remotely hosted code or model is downloaded or executed.

## Permission justifications

### `storage`

Stores filename preferences, tags and unavailable-app behavior in `chrome.storage.sync`. Import status, retry tasks and optional processed pet assets are stored in `chrome.storage.local`. A directory handle chosen by the user is stored locally in IndexedDB. The extension does not operate a storage server.

### `downloads`

Provides the user-requested local fallback when the desktop app is unavailable or local download mode is selected. It saves only media from the post on which the user clicked the archive button.

### `alarms`

Retries pending imports at a short interval only when the user selected the wait-and-retry option and the desktop app was unavailable. Completed tasks are removed from the local queue.

### `activeTab`

Used only after the user explicitly uploads a pet from the extension popup. It grants temporary access to the current tab so CAT·LOGUE can show one short preview animation when its normal content script is not already present. Restoring the default pet does not trigger this animation.

### `scripting`

Used with `activeTab` only to inject the packaged `rain_player.js` into the current tab for the one-time pet preview after a user-initiated upload. The file is bundled with CAT·LOGUE and removes itself when the animation finishes.

### Supported-site host access

Lets the extension place its archive button and temporarily inspect accessible public-post response data for post identifiers and media URLs. Nothing is imported or downloaded until the user clicks the archive button.

### Media-CDN host access

Used only to retrieve media selected by the user for the local download workflow.

### `localhost:41595` and `127.0.0.1:41595`

Connects to the desktop library API on the same computer to check availability, list folders and send the selected media URL plus source metadata for import. These loopback addresses are not internet servers.

### Background removal

The optional U2-Net ONNX model, ONNX Runtime JavaScript and required WebAssembly files are packaged under `lib/`. The pet image and inference inputs stay in the extension context; no background-removal network request is made.

## Reviewer test instructions

1. Install version 3.9.7 and open the Eagle desktop app.
2. Open an accessible post containing one or more images or a video on a supported service.
3. Click the cat-shaped archive button in the post action row.
4. Confirm that the media appears in the desktop library and that the original post URL is present.
5. Close the desktop app. In Settings choose **Save to a folder**, select a directory, then click the archive button on a post. Confirm that the media is written to that directory. If no directory was chosen, the extension uses Chrome Downloads under `CAT·LOGUE/`.
6. Choose **Wait for Eagle**, close the desktop app, archive a post, reopen the app and wait for the local retry.
7. Open the extension popup, upload an image and click **Upload & AI cut**. Confirm that the processed pet appears in the popup and supported-site buttons, and that one short preview animation plays on the active tab. Click **Restore default** and confirm that the default cat returns without a full-screen animation.

### Dashboard test instructions — 500 characters maximum

No credentials are required. To test without the desktop app, open a public supported social post containing an image or video and click the cat-shaped archive button beside the post. Chrome will save the selected media locally. Open the extension popup and choose Open settings to select a download folder or upload an optional pet image. Direct library import requires the compatible desktop app running locally on port 41595.

## Short privacy disclosure

CAT·LOGUE processes supported-page URLs, accessible post data and media URLs only to perform the archive action selected by the user. Selected data is sent to the desktop app on the same computer or fetched from the source platform for a local download. Preferences may use Chrome Sync; pet assets, folder access and retry tasks remain in extension-local storage. There is no developer-operated analytics, advertising, account or upload server.

## Pre-submission checklist

- Upload `catlogue-3.9.7-store.zip`, not an older ZIP.
- Confirm the dashboard displays version **3.9.7** and title **CAT·LOGUE**.
- Replace the previous summary and detailed description with the exact concise copy above.
- Publish the updated privacy policy URL before clicking **Submit for review**.
- In the Privacy tab, update the remote-code answer and permission justifications.
- Keep screenshots focused on actual functionality; do not add keyword overlays or extra brand lists.

## Official Chrome references

- https://developer.chrome.com/docs/webstore/troubleshooting
- https://developer.chrome.com/docs/webstore/program-policies/listing-requirements
- https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements
- https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code
