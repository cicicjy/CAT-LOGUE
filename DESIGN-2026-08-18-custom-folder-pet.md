# X-Eagle 设计稿 v1：自定义灵感文件夹 + 自定义宠物

> 日期：2026-08-18 ｜ 状态：已确认决策，待实现 ｜ 目标版本：3.7.0（一次提交 Chrome Web Store）
> 本稿只覆盖两个功能：① 设置页"读取用户自己的 Eagle 文件夹"选择灵感流目标文件夹；② 自定义宠物（Phase 1 简单版）。
> Phase 2（完整 Mascot Kit：去背景 + 轮廓生成）只列摘要，不展开。

### 决策记录（2026-08-18 用户确认）

1. 文件夹范围：只做**灵感流文件夹选择器**（不做默认保存文件夹、不做自定义 API 端口）。
2. 智能文件夹：**一起做**——选择器增加 Smart folders 标签页；实测后定论：**仅展示说明，不作为保存目标**（素材会落未整理，见 §1.3）。
3. 宠物方案：**Phase 1 简单版**（上传 + 固定方形裁剪 + 替换四处实体猫位置）。
4. UI 语言：**保持英文**，新增区块沿用现有英文风格。

---

## 0. 背景与约束

- X-Eagle 是 MV3 Chrome 扩展，通过 Eagle 本地 API（默认 `http://localhost:41595`，写死在 `service_worker.js` 与 `manifest.json`）保存素材。
- 现状：设置页的 `inspirationFolder` 是**手填文本框**（默认 `🎬创意视频`），只用于 IG 灵感流；普通保存永远进 Unsorted。文件夹 id 按名字解析并缓存（`FOLDER_CACHE_KEY`），目标文件夹不存在时**自动创建**（`createFolder`）。
- 猫猫资产：idle 按钮 = 内嵌 SVG 轮廓（`ui_core.js` 的 `CAT_ICON`）；hover/成功/右上角成功猫/弹窗名片/设置页猫标 = `assets/cat-success.png`（web_accessible）。
- 隐私基线（沿用 PRIVACY.md）：**不向任何服务器上传用户素材与图片**；所有处理在本机完成。

---

## 1. 功能一：灵感文件夹选择器

### 1.1 用户故事

> 我是一个 Eagle 老用户，文件夹结构和开发者不一样。我不想手打文件夹名，希望打开设置页就能**看到我自己 Eagle 里真实的文件夹树**，点一下选中的那个作为灵感收藏的落点；如果它不存在，保存时自动创建。

### 1.2 设置页交互（options.html）

**布局**（替换现在的 `Inspiration folder` 文本框那一行）：

```
Inspiration folder ─────────────────────────────
[ 🎬创意视频                          ]  (text input，保留为唯一真相源)
[ 从我的 Eagle 里选择… ]  (secondary button)    ← 打开文件夹选择器
small: "Subfolders for categories are created automatically."
```

**文件夹选择器 = 弹层（modal），含两个标签页 `Folders` / `Smart folders`**，状态机：

| 状态 | 触发 | UI |
|---|---|---|
| 未连接/检查中 | 打开弹层时自动 `GET /api/folder/list` | 转圈 + "Reading your Eagle library…" |
| 已连接 + 有文件夹 | 成功返回 | **Folders 页**：树状列表，文件夹名按层级缩进，可展开子文件夹；**高亮当前已选**；每行右侧显示"已存在"徽标 |
| 已连接 + 空库 | `data` 为空 | "Your Eagle has no folders yet." + 关闭按钮 |
| 连接失败 | fetch 抛错/超时（3s） | "Can't reach Eagle. Make sure Eagle is running with its API enabled." + [Try again]；输入框照常可用 |

**Smart folders 页**（切 tab 时 `GET /api/v2/smartFolder/get`）：
- 平铺列表：智能文件夹名 + 规则摘要（`conditions`，若 API 返回），徽标 `Smart`；
- **仅展示，不可选为保存目标**（2026-08-18 实测定论，见 §1.3）：顶部信息条
  `"Smart folders are saved searches. Items saved here would land in Unsorted and only appear if they match the rules — pick a real folder instead."`；
- 智能文件夹不支持层级，无需展开。

**选择行为**：
- 点击某行 → 该行高亮，输入框填上该文件夹名，弹层显示"Selected: 🎬创意视频"，[Apply] 按钮启用。
- [Apply] → 写入 `chrome.storage.sync.inspirationFolder`（**仍是字符串名**，schema 不变，service_worker 逻辑零改动），弹层关闭。
- 输入框保留手填能力（语义：**填的名字不存在时，首次保存自动创建**——维持现有行为）。弹层只是"帮助填框"。
- 弹层头部显示连接信息（可选）：Eagle 版本（`/api/application/info`）与当前库名（`/api/library/info`，若接口可用），让用户确认连的是对的库。

**细节规则**：
- 树渲染懒展开：只渲染第一层 + 当前选中项的展开路径，点展开箭头再拉子层（`children`），避免大库卡顿。
- 弹层内不缓存旧数据：每次打开重新拉取，保证看到最新结构。
- 父/子文件夹都要可选（用户可能想直接把灵感收到某个子文件夹里，而不只是主文件夹）。

### 1.3 接口与数据流

```
options.js ──fetch──▶ GET http://localhost:41595/api/folder/list
                          └▶ data: [{ id, name, children: [...] }]
                  ──fetch──▶ GET http://localhost:41595/api/v2/smartFolder/get   （Smart folders 页，仅展示）
                          └▶ data: { data: [{ id, name, conditions, ... }] }
用户点选 ──▶ chrome.storage.sync.set({ inspirationFolder: "文件夹名" })
service_worker.js 导入时（现有逻辑，不改）：
  resolveFolderId(task, settings) ──按名字找/建普通文件夹──▶ folderId ──▶ addFromURL
```

- 只存**名字**，不存 id（id 会随库变化；现有 `FOLDER_CACHE_KEY` 缓存已处理重解析，`onInstalled` 会清缓存）。
- 文件夹选择器仅在 Eagle 开着时可用；Eagle 没开不阻塞设置页其他功能。

**智能文件夹实测结论（2026-08-18，本机 Eagle 4.0.0）**：
- 把智能文件夹 id 作为 `addFromURL` 的 `folderId`，Eagle **接受且不报错**，但素材物理上落在**未整理**（`folders: []`）；
- 素材是否显示在智能文件夹里，取决于**是否匹配该文件夹的筛选规则**（用"匹配一切"和"永不匹配"两条规则实测验证）；
- 因此智能文件夹**不是有效保存落点**：用户选了它，素材会"消失"在未整理里。定论：Smart folders 页**仅展示说明**，保存目标只能是真实文件夹。`service_worker.js` 无需改动。

### 1.4 文案（延续现有英文 UI 风格）

- Button: `Choose from my Eagle…`
- Modal title: `Choose inspiration folder`
- Loading: `Reading your Eagle library…`
- Connected: `Connected · Eagle {version}`
- Success line: `Selected: {name}`
- Empty: `Your Eagle has no folders yet.`
- Error: `Can't reach Eagle. Make sure Eagle is running with its API enabled.` + `Try again`
- Hint（输入框下）: `Subfolders are created automatically from your categories.`

### 1.5 边界情况

| 情况 | 行为 |
|---|---|
| Eagle 未开/API 未开 | 弹层显示错误 + Try again；输入框照常可用 |
| 选中后被用户在 Eagle 里改名 | 导入时按新名字解析失败 → 现有逻辑自动**重新创建**同名文件夹（可接受；文档注明） |
| 用户有多个 Eagle 库 | API 反映 Eagle 当前打开的库；弹层头部显示库名帮助确认 |
| 大库（几百个文件夹） | 懒展开，不一次渲染全树 |
| 输入框填了不存在的名字 | 弹层 Apply 前提示：`"{name}" doesn't exist yet — it will be created on first save`（黄色提示，不阻止） |
| 选中智能文件夹 | **不可选为保存目标**（实测定论）：点击只显示说明条，不填输入框 |
| 智能文件夹列表为空 | Smart 页显示 "No smart folders yet." |

### 1.6 涉及文件与改动点

| 文件 | 改动 |
|---|---|
| `options.html` | 输入框行 + "Choose from my Eagle…" 按钮；弹层结构（Folders/Smart folders 双 tab） |
| `options.js` | 拉取 `/api/folder/list`、`/api/smartFolder/list`、渲染树/列表、选中写入 sync；错误/空/懒展开逻辑 |
| `styles.css` | 弹层、树状列表、tab、徽标样式 |
| `service_worker.js` | **零改动**（复用现有名字→普通文件夹→自动创建解析） |

---

## 2. 功能二：自定义宠物（Phase 1 简单版）

### 2.1 用户故事

> 我不想看到开发者家的猫。我想把我的猫/狗/任何东西传上去：设置页选一张照片，裁剪成方图，之后**按钮点亮时、保存成功啵出来的那只猫**都换成我的宠物。换完立刻生效，随时能换回默认猫。

### 2.2 设置页交互（options.html，新增 "Your pet" 区块）

```
Your pet ──────────────────────────────────────
[ 当前宠物预览 ] [ 上传照片 ] [ 恢复默认猫 ]
small: "Processed and stored only on this device. Nothing is uploaded."
```

**上传 → 裁剪弹层（核心交互）**：

1. 点 [Upload a photo] → `<input type="file" accept="image/*">`（≤ 20MB）。
2. 打开裁剪弹层（沿用灵感面板的视觉语言）：
   - 中央正方形舞台（如 320×320）：图片 `object-fit: cover` 铺满（横幅/竖图都默认"铺满"不留白），**方形裁剪框固定居中**；
   - 拖动 = 平移；滚轮 / 滑杆 = 缩放（1x–3x）；
   - 右下角实时小预览（圆角 1:1 效果）；
   - 按钮：`Cancel` / `Use this photo`（Esc = Cancel）。
3. [Use this photo] → 本地 canvas 处理（见 2.3）→ 预览卡片更新 → 写入 `chrome.storage.local` → 提示 `Pet updated`。
4. [Restore default cat] → 清空 local 键 → 全部 UI 回到 `cat-success.png`。

### 2.3 本地处理管线（options.js 内，纯 canvas）

```
文件 → createImageBitmap(file, { imageOrientation: "from-image" })   // 修正手机 EXIF 方向
    → 按裁剪框源矩形绘制到 512×512 canvas（cover 语义）
    → 导出 WebP q0.85（不支持则 JPEG q0.85）
    → 再缩一版 128×128（按钮态用）
    → { petImageLarge, petImageSmall } → chrome.storage.local.set
```

- 512px WebP 约 30–80KB，128px 约 5–15KB，远低于 local 10MB 配额。
- **不存 sync**：sync 单 key 8KB 上限装不下图片；且纯本机存储符合隐私文案。
- 宠物图是**方图**，圆角/圆形遮罩在渲染时用 CSS `border-radius` 实现，不烧进像素（Phase 2 才做透明蒙版）。

### 2.4 应用位置与实时生效

| 位置 | 用哪张 | 说明 |
|---|---|---|
| 按钮 hover/成功态 `.x-eagle-icon-real` | `petImageSmall` | 内容脚本注入 |
| 右上角成功猫 `celebrate()` | `petImageLarge` | 内容脚本注入 |
| 弹窗名片 `popup.html` | `petImageLarge` | 扩展页 |
| 设置页猫标 `options.html` | `petImageLarge` | 扩展页 |
| idle 按钮轮廓 SVG | **不用宠物** | Phase 1 保留默认轮廓猫 |
| 工具栏图标 icon16/48/128 | **不用宠物** | 保持品牌猫 |

**内容脚本实时生效**（无需刷新页面）：
- `ui_core.js` 在 document_start 读一次 `chrome.storage.local` 并缓存；
- 同时监听 `chrome.storage.onChanged`（内容脚本可用）：`petImageSmall/Large` 变化时，直接改已注入的 `<img>.src`；
- 这样"换宠物"在已打开的三平台页面上立即生效，新按钮直接读缓存。

### 2.5 存储与隐私

- 键：`petImageLarge`、`petImageSmall`（chrome.storage.local，仅本机，随扩展卸载清除）。
- 设置页文案明示：`Processed and stored only on this device. Nothing is uploaded.`
- 恢复默认 = 删除两键，不残留。

### 2.6 边界情况

| 情况 | 行为 |
|---|---|
| 非图片文件 | 文件选择器过滤 + 校验，弹提示 |
| 超大图（>20MB） | 拒绝并提示 |
| 手机竖图/横幅图 | 默认 cover 铺满方形舞台，用户可平移/缩放找构图 |
| 无 WebP 支持 | 回退 JPEG |
| 换宠物后不刷新 | storage.onChanged 实时换 src |
| 恢复默认 | 两键删除，UI 回退内置猫 |

### 2.7 涉及文件与改动点

| 文件 | 改动 |
|---|---|
| `options.html/js` | "Your pet" 区块 + 上传/裁剪弹层 + canvas 管线 + local 读写 |
| `styles.css` | 宠物预览卡、裁剪弹层 |
| `ui_core.js` | `createIconButton`/`celebrate` 支持宠物 dataURL；`chrome.storage.onChanged` 实时换图 |
| `popup.html/js` | 读 `petImageLarge` 替换名片 `<img src>` |
| `manifest.json` | **无需改动**（dataURL 不需要 web_accessible_resources） |

---

## 3. Phase 2 预留（完整 Mascot Kit，摘要）

- 本地去背景：点选背景 + 容差 + 橡皮/恢复笔刷；支持透明 PNG 直传。
- 由 alpha 蒙版生成**轮廓资产**，idle 按钮也换成自定义轮廓，三平台统一预览。
- 宠物毛发边缘是难点，必须人工修补；自动分割方案（如 WASM 模型）体积大，先不引入。
- 验收：无上传、可随时恢复内置猫、小尺寸下可读。

---

## 4. 验收标准（Phase 1）

- [ ] 设置页能从用户自己的 Eagle 读取文件夹树并点选（含 Smart folders 标签页，仅展示），输入框回填名字，schema 不变；`service_worker` 零改动。
- [ ] 智能文件夹落点已实测（2026-08-18）：不作为保存目标，Smart 页仅展示 + 说明条，不误导用户。
- [ ] Eagle 未开时选择器优雅报错，手填输入不受影响；填不存在的名字有黄色提示（首次保存自动创建）。
- [ ] 上传照片 → 固定方形裁剪（平移+缩放）→ 按钮/成功猫/弹窗/设置页四处置换成宠物，已打开页面**无需刷新即生效**。
- [ ] 恢复默认猫一键生效；无任何图片上传到服务器。
- [ ] manifest 版本 bump 至 3.7.0，重新打包 zip，CHANGELOG/README/STORE-LISTING 更新（商店描述提"choose your own Eagle folder + your own pet"）。

---

## 5. 风险与开放问题

1. **智能文件夹落点（已实测定论）**：智能文件夹是筛选规则；实测（Eagle 4.0.0）确认素材只会落在未整理、按规则显隐，故**不作为保存目标**，Smart 页仅展示。参考：官方 [Smart Folder API](https://developer.eagle.cool/web-api/api/smart-folder.md)、[addFromURL](https://api.eagle.cool/item/add-from-url.md)。
2. `/api/library/info` 库名展示是锦上添花，若接口不可用则只显示版本号——不影响主流程。
3. 宠物图在 X 按钮 20–27px 尺寸下的可读性：小图 128px 足够，但深色/低对比照片可能糊成一团——预览里给出"按钮尺寸"小样，用户自己判断。
