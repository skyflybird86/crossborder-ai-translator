# Chrome Web Store 上架资料 · 跨境多语种 AI 翻译助手

> 版本 3.4.0 ｜ 2026-12-24
> 本文按开发者后台的三个标签页组织，每一栏都是**可直接复制粘贴**的内容。
> 隐私政策 URL 已上线并验证可访问：`https://skyflybird86.github.io/crossborder-ai-translator/privacy.html`

---

## 0. 上架前必须知道的三件事

| 事项 | 说明 |
|---|---|
| **开发者账号** | 一次性 5 美元注册费。Google 账号**必须开启两步验证**，否则无法发布或更新。开发者邮箱创建后不可更改，建议单独开一个专用邮箱（审核结果、拒审原因都发这里）。 |
| **交易者身份** | 本扩展免费、无内购、无广告、不为任何公司业务导流 → 注册时选 **Non-trader（非交易者）**。选 Trader 会把你的法定姓名、地址、电话、邮箱**永久公开**在详情页底部。 |
| **可发布数量** | 新发布者上限 **2 个**扩展。本扩展占 1 个名额。 |

**审核周期**：多数几天内，官方说法「数天到数周」。有宽 host 权限会触发更深入的人工审核，做好 **1~2 周**缓冲。审核期间被拒不影响线上旧版本，修正后递增 version 重提即可。

---

## 1. 商品详情（Store listing）

### 名称（≤45 字符）

```
跨境多语种 AI 翻译助手
```

### 简短摘要（≤132 字符）

```
妙手 ERP 商品一键采集，AI 多语种文本本地化 + 图片翻译，自备 Key 图片翻译成本低至 ¥0.004/张。
```

> 共 52 字符，安全。摘要出现在搜索结果与分类页，务必把「妙手 ERP」「图片翻译」「自备 Key 成本低」三个卖点放进去。

### 详细描述

```
做 TikTok 东南亚站点时，货源商品信息大多是中文，而马来语、泰语、越南语、印尼语站点需要当地语言上架。商品图上的中文文案不翻译，转化率直接打折。

这个扩展把整条本地化链路压缩成几次点击：采集 → 翻译 → 回填 → 上传，全在妙手 ERP 商品编辑页内完成。

【一键采集】
在妙手 ERP 商品编辑页点一下，自动提取商品标题、SKU 规格、描述文本、描述图与主图，自动去重并还原阿里云 CDN 原图。

【AI 文本本地化】
调用 DeepSeek 生成符合当地搜索习惯的标题、规格与描述。支持马来语、泰语、越南语、印尼语、菲律宾语、英语、西班牙语、法语、德语、葡萄牙语、日语、韩语、阿拉伯语共 13 种语言。可开启「双语 SEO 标题」，输出「目标语核心词 + 英语通用词」组合。SKU 数量严格对齐并自动去重，避免 ERP 保存时报错。

【图片翻译】
调用阿里云千问 Qwen-MT-Image 翻译商品图上的文字，保留原排版，输出可直接上架的 JPG。支持 55 种语言任意互译，一个商品 6~20 张图可批量勾选翻译，并发 2、429 自动重试。可开启「商品主体保护」，跳过人物、包装、Logo 上的文字以避免误改。

【一键回填与上传】
译文自动回填到标题、SKU、描述字段（兼容 TinyMCE 富文本，保留描述中原有图片）。译后图片直接提交到 ERP「产品图片」上传队列，无需先保存到本地，ERP 上传完成后即可在产品描述中引用。

【省钱看板】
侧边栏实时显示累计节省金额、已翻译张数与实际成本。千问图片翻译约 ¥0.004/张，传统按次付费工具约 ¥0.05/张，差约 10 倍。一个商品 15 张图、10 个站点，算下来是笔实在的账。

【图片预检】
自动校验图片格式、尺寸（15~8192px）与长宽比（<10:1），不合规的图直接标红跳过，不浪费 API 调用。

【快捷粘贴模式】
不登录任何 ERP 也能用：粘贴文本或 Ctrl+V 粘贴图片，直接翻译。适合临时翻译、改几个标题词、验证效果。

【隐私】
没有自有后端服务器。API Key 只存在你自己浏览器的 chrome.storage.local，不上传任何服务器。页面内容只在你主动点击时，发送到你自己配置的翻译服务。首次使用会在扩展内明确告知并征得你的同意。

【演示模式】
不填 API Key 也能完整体验全流程，由本地生成样例译文与译图，不产生任何费用。适合先看看效果再决定要不要配置 Key。

【使用前提】
需要自行申请 DeepSeek API Key 与阿里云百炼 DashScope API Key。首发适配妙手 ERP 商品编辑页（erp.91miaoshou.com），采用站点适配器架构，后续可扩展至 1688、亚马逊、Shopee 等后台。

开源地址：https://github.com/skyflybird86/crossborder-ai-translator
```

> ⚠️ **不要在末尾再挂一串 `keywords: xxx, xxx`**。Chrome 商店的 Keyword spam 政策明确禁止堆砌关键词，塞得越多越容易被拒。上面正文里已经自然包含了 TikTok、妙手 ERP、DeepSeek、千问、马来语、泰语等词，这才是正确做法。

### 类别

```
生产力工具（Productivity）
```

### 语言

```
中文（简体）
```

> 可选：再补一个 `English (United States)` 本地化条目，标题填 `Cross-border AI Translator`，正文用英文版（见第 5 节）。

### 成人内容

```
否
```

### 图标

上传 `extension/icons/icon128-store.png`（128×128，实际画面 96×96，四边 16px 透明内边距）。

### 屏幕截图（至少 1 张，最多 5 张）

全部为 1280×800 全出血，位于 `store-assets/store-screenshots/`：

| 顺序 | 文件 | 展示内容 |
|---|---|---|
| 1 | `01-collect.png` | 一键采集商品信息与图片 |
| 2 | `02-text-translate.png` | AI 文本翻译 + 省钱看板 |
| 3 | `03-batch-image.png` | 批量图片翻译，原图与成图并排对比 |
| 4 | `04-image-result.png` | 译后成图放大预览（马来语实例） |
| 5 | `05-upload.png` | 一键上传到产品图片 |

> 截图中的店铺名、店铺 ID、商品 ID 已做模糊处理，不含任何个人账号信息。

### 小宣传图块（必需）

上传 `store-assets/promo/small-promo-440x280.png`（440×280）。

### 顶部滚动宣传图块（可选，建议提供）

上传 `store-assets/promo/marquee-1400x560.png`（1400×560）。提供后才有资格被选入商店首页轮播，是免费曝光位。

### 官方网址 / 支持网址

```
https://github.com/skyflybird86/crossborder-ai-translator
```

---

## 2. 隐私权（Privacy practices）

### 隐私政策 URL

```
https://skyflybird86.github.io/crossborder-ai-translator/privacy.html
```

### 单一用途说明

```
本扩展的单一用途是：在电商商品编辑页面中完成多语种商品文案与商品图片的 AI 翻译、回填与上传。

采集、翻译、回填、上传、快捷粘贴、演示模式都是「商品本地化翻译」这一个用途下的不同操作环节，不是多个独立用途。费用看板展示的是用户自己翻译张数与成本的对比统计，不向开发者回传任何数据，也不服务于其它目的。
```

### 权限理由（逐条填写，空着或写套话会被拒）

| 权限 | 填写内容 |
|---|---|
| `scripting` | 向当前妙手 ERP 标签页注入站点适配脚本，用于读取商品标题、SKU、描述与图片，并将译文写回页面表单。这是扩展唯一的内容访问方式，且仅在你点击「一键采集」「一键回填」「一键上传」时触发。 |
| `sidePanel` | 在浏览器侧边栏提供操作界面（采集、翻译、图片勾选、回填、设置）。 |
| `storage` | 在本机 `chrome.storage.local` 保存你填写的 API Key、语言偏好、费用单价与累计翻译张数。不上传到任何服务器。 |
| `clipboardWrite` | 把你点击「复制成图」时的译后图片写入剪贴板，便于直接粘贴到 ERP 或其他工具。 |
| `https://*.91miaoshou.com/*` | 妙手 ERP 商品编辑页的采集、回填与图片上传。该权限与 `scripting` 配合使用：内容脚本只运行在妙手域内。 |
| `https://api.deepseek.com/*` | 调用 DeepSeek 文本翻译接口（`/chat/completions`），发送商品标题、SKU 与描述文本。请求由浏览器直连，不经过开发者服务器。 |
| `https://cn-beijing.maas.qianwenaiapi.com/*` | 调用阿里云百炼千问图片翻译接口（`image-synthesis`），发送商品图片。请求由浏览器直连，不经过开发者服务器。 |
| `https://*.alicdn.com/*` | 商品主图托管在阿里云 CDN。扩展读取这些图片以在侧边栏展示缩略图、并用 `Image` 对象读取宽高做尺寸预检（不读取像素内容）。 |
| 可选站点权限 `https://*/*` | 仅当你在设置中填写了**自定义 API Endpoint**（兼容 OpenAI 协议的自建或其他云服务）时，就该**单一域名**按需申请。默认不授予，可在浏览器扩展设置中随时撤销。 |

### 数据使用声明（勾选项）

**是否收集或传输用户数据？**

| 数据类别 | 勾选 | 说明 |
|---|---|---|
| 个人身份信息 | 否 | — |
| 健康信息 | 否 | — |
| 金融与支付信息 | 否 | — |
| 身份验证信息 | **是** | 你在设置中填写的 DeepSeek / DashScope API Key。仅保存在本机 `chrome.storage.local`，用于向对应服务商发起认证请求。开发者不接收。 |
| 个人通讯 | 否 | — |
| 位置信息 | 否 | — |
| 网络记录（浏览历史） | 否 | 扩展不记录你访问过的网页列表，仅在你点击时读取当前页内容。 |
| 用户活动 | 否 | 不采集点击、滚动、击键等活动记录。 |
| 网站内容 | **是** | 你主动点击「一键采集」时读取商品标题、SKU、描述文本与商品图片，作为待翻译素材发送给你自己配置的翻译服务（DeepSeek / 阿里云千问），并用于回填与上传。快捷粘贴模式不读取网页内容。 |
| 其他用户数据 | 否 | — |

**三条自我声明**（全部必须为「是」表示确认）：

- ✅ 不向第三方出售或转让用户数据（核准用途除外）
- ✅ 不将用户数据用于与扩展核心功能无关的目的
- ✅ 不将用户数据用于判定信用度或放贷资格

### 远程代码声明

```
本扩展不使用远程代码。所有 JavaScript 均打包在扩展包内，不加载、不执行任何远程脚本，也不使用 eval 或动态代码执行。仅通过 fetch 调用你配置的翻译 API。
```

---

## 3. 分发（Distribution）

| 选项 | 建议 | 说明 |
|---|---|---|
| 可见性 | **公开（Public）** | 商店可搜索、可安装。如果想先小范围验证，可先选「不公开（Unlisted）」——只有拿到链接的人能安装，但审核标准一样严格，通过后再转公开。 |
| 地区 | 全部 | 免费、无内购，定价栏不用管。 |
| 付费模式 | 免费 | — |

---

## 4. 审核说明（给审核员的操作路径）

> 这一栏由**你**填写在后台。审核员没有你的 API Key，也进不去需要登录的妙手 ERP，所以**必须给出一条不需要任何凭据的完整验证路径**。这是最容易被拒（Yellow Magnesium：功能无法正常使用）的地方。

```
扩展已内置「演示模式」，无需 API Key、无需登录任何账号即可完整体验全流程，验证步骤如下：

1. 安装扩展后，点击工具栏的扩展图标打开侧边栏。
2. 首次使用会弹出《数据处理说明》，点击「我已阅读并同意」继续（这是产品的用户授权流程）。
3. 打开侧边栏「设置」标签页，开启「演示模式（无需 API Key）」并点击「保存配置」。此时顶部状态标识会变为「演示模式」。
4. 打开「快捷粘贴模式」标签页（此模式不读取任何网页内容，在任意页面均可使用）：
   a. 在「文本粘贴区」输入任意商品标题（例如：便携式磁吸车载充电器 120W 适用 Type-C），点击「翻译这段文本」，下方立即显示译文结果。
   b. 在「图片粘贴区」点击后按 Ctrl+V 粘贴任意图片，点击「翻译粘贴的图片」，下方即显示译后成图，可点击「复制成图」验证剪贴板写入。
5. 「页面采集模式」需要妙手 ERP 账号，本审核环境无该账号，故未执行；该模式的功能与上述粘贴模式共用同一套翻译与回填逻辑。

如需验证真实翻译链路，可自行申请 DeepSeek 与阿里云百炼的免费额度 API Key，在「设置」中填入后关闭演示模式即可。开发者不接收、不存储任何用户数据，翻译请求由浏览器直连用户自己配置的服务商。
```

> **要点**：演示模式是「无凭据可验证」的关键保险。如果不想要演示模式，那就必须在审核说明里提供可用的测试 Key，并说明妙手 ERP 的测试账号——但这两个都不太现实，所以演示模式是最稳的路径。

---

## 5. 英文本地化条目（可选，用于扩大海外覆盖）

**名称**

```
Cross-border AI Translator
```

**简短摘要**

```
One-click collection from Miaoshou ERP, AI translation for product titles, specs, descriptions and images in 13 languages.
```

**详细描述**

```
Localizing products for TikTok Shop in Southeast Asia means translating Chinese supplier copy into Malay, Thai, Vietnamese and Indonesian — and translating the text baked into your product images too. Miss either one and your listing loses conversion.

This extension compresses that workflow into a few clicks, entirely inside the Miaoshou ERP product editor.

Collect: One click extracts the product title, SKU specs, description text, description images and main images, de-duplicated and restored to full-resolution CDN originals.

Translate text: DeepSeek generates search-friendly titles, specs and descriptions in 13 languages, including Malay, Thai, Vietnamese, Indonesian, Filipino, English, Spanish, French, German, Portuguese, Japanese, Korean and Arabic. SKU counts are kept strictly aligned and de-duplicated so the ERP never rejects your save.

Translate images: Alibaba Cloud Qwen-MT-Image translates the text inside your product images while preserving the original layout, outputting upload-ready JPG files. Batch-select dozens of images across a product, with automatic 429 retry.

Fill back and upload: Translations are written straight back into the title, SKU and description fields (TinyMCE-safe, original description images preserved). Translated images are submitted directly to the ERP product image upload queue — no local saving required.

Cost tracking: A live panel shows cumulative savings, images translated and actual spend. Roughly $0.0005 per image versus $0.007 with pay-per-use tools — about 10x cheaper, which adds up fast across dozens of images and multiple storefronts.

Paste mode: Translate text or pasted images without logging into any ERP.

Privacy: No backend of our own. Your API keys stay in local browser storage, and page content is sent only to the translation services you configure, only after you click. A clear in-extension disclosure asks for your consent on first use.

Demo mode: Try the complete flow with no API key — sample translations and images are generated locally, at no cost.

Requires your own DeepSeek API key and Alibaba Cloud DashScope API key. Ships with an adapter for the Miaoshou ERP product editor (erp.91miaoshou.com), with an adapter architecture ready for 1688, Amazon and Shopee.

Open source: https://github.com/skyflybird86/crossborder-ai-translator
```

---

## 6. 提交前最终检查清单

**代码侧**

- [x] `manifest_version: 3`
- [x] `manifest.json` 位于 zip 根目录
- [x] manifest 引用的所有文件都在包内（脚本已校验，15 个文件无缺失）
- [x] `name` ≤45 字符、`description` ≤132 字符
- [x] 无远程代码（无外部 `<script>`、无 `eval`、无远程字符串执行）
- [x] 代码未混淆，逻辑可读
- [x] 权限最小化：已移除冗余 `activeTab`；宽权限仅为可选且需用户主动触发
- [x] 版本号已递增至 3.4.0（相对已上传版本必须更高）

**素材侧**

- [x] 商店图标 128×128（`extension/icons/icon128-store.png`）
- [x] 截图 5 张 1280×800，全出血方角，无个人信息
- [x] 小宣传图 440×280
- [x] 顶部宣传图 1400×560（可选加分）

**文案与披露侧**

- [x] 隐私政策 URL 公网可访问（HTTPS，HTTP 200，已验证）
- [x] 隐私政策内容与实际数据行为逐条对应
- [x] 商店描述、权限理由、数据披露三处口径一致
- [x] 单一用途说明清晰
- [x] 审核说明给出无需凭据的完整验证路径

**账号侧**

- [ ] 已注册 Chrome Web Store 开发者账号（$5）
- [ ] Google 账号已开启两步验证
- [ ] 已选择 Non-trader（非交易者）身份
- [ ] 已验证联系邮箱（能收到审核结果）

---

## 7. 提交后

1. 首次提交会进人工审核，做好 **1~2 周**缓冲。
2. **不要取消并重新提交待审项目**——这会重置队列位置，只会更慢。
3. 收到拒审邮件后，按邮件里写的违规 ID 定位问题（Blue Argon 远程代码 / Yellow Magnesium 功能不可用 / Purple Potassium 权限过多 / Red Titanium 代码混淆 / Purple Lithium 披露问题），逐条整改并递增 version 重提。
4. 审核通过后，先自己装一遍线上版跑通全流程，确认无误再开始推广。

---

## 8. 素材文件索引

```
store-assets/
├── build_store_assets.py            # 素材生成脚本（改配色/文案后重跑即可）
├── screenshots/                     # 原始宽屏截图（打码前）
├── store-screenshots/               # ⭐ 上传用 1280×800 商店截图 ×5
│   ├── 01-collect.png
│   ├── 02-text-translate.png
│   ├── 03-batch-image.png
│   ├── 04-image-result.png
│   └── 05-upload.png
└── promo/                           # ⭐ 上传用宣传图
    ├── small-promo-440x280.png
    └── marquee-1400x560.png

extension/icons/icon128-store.png     # ⭐ 上传用商店图标
dist/crossborder-ai-translator-v3.4.0.zip   # ⭐ 上传用扩展包
docs/privacy.html                    # 隐私政策页面（已发布到 GitHub Pages）
tools/build_privacy_page.py          # PRIVACY.md → privacy.html
```
