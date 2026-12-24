# 跨境多语种 AI 翻译助手（Chrome 扩展）

面向跨境电商多站点运营的通用多语种 AI 翻译插件：**页面采集 → 文本本地化 → 图片翻译 → 一键回填 / 一键上传**，纯前端 BYOK（用户自备平台 Key），无需后端服务。

首发适配 **妙手 ERP 产品编辑页**（`erp.91miaoshou.com`），采用 Site Adapter 模式，后续可扩展至 1688 / 亚马逊 / Shopee 等后台。

---

## 功能特性

### 1. 页面采集（妙手 ERP）
- 产品标题（语义锚点定位，排除批量关键词框）
- SKU 规格值（`.sale-attribute-value-item`）
- 产品描述（TinyMCE 纯文本 + 描述内图片）
- 产品图片（`.product-picture-list` 主图 + 描述图，自动去重、还原 alicdn 原图）

### 2. 文本翻译（DeepSeek）
- 直连 DeepSeek OpenAI 兼容接口（`deepseek-chat`）
- 多语种本地化 Prompt，支持 `ms / th / vi / id / tl / en / es / fr / de / pt / ja / ko / ar`
- 双语 SEO 标题开关（目标语核心词 + 英语通用词，≤120 字符）
- SKU 数量严格对齐 + 唯一性去重，避免 ERP 保存报错
- 输出简洁 HTML（`<p>` / `<ul><li>`）

### 3. 图片翻译（千问 Qwen-MT-Image）
- 直连 `qwen-mt-image-2.0` 同步接口（`image-synthesis`）
- 支持 55 种语言任意互译（含马来语 `ms`、泰语 `th`、越南语 `vi`、印尼语 `id` 等）
- 输出 JPG，保留原排版；支持 `image_url` 与 `image_base64` 两种输入
- 输出统一取 base64（`ext.config.outputFormat: "base64"`），规避 24h URL 过期与跨域问题
- 商品主体保护开关（`ext.config.imageSegment`，默认关闭，避免漏翻包装/主体文字）
- 菲律宾语 `tl` 不在支持列表，自动回退英语 `en` 并提示
- 批量翻译并发 2（匹配官方并发限制），429 自动重试，单张超时 120s

### 4. 图片预检
- 支持格式：`jpg / jpeg / png / bmp / gif / webp`
- 尺寸：宽高 15~8192px，长宽比 < 10:1
- 不合规图片自动禁用勾选并标红提示

### 5. 一键回填与上传
- 文本回填：标题、SKU、描述（兼容 TinyMCE iframe + textarea，原生 setter + `input/change` 事件同步 Vue）
- 图片上传：通过 ERP 页面「添加新图片 → 本地上传」的文件 input，用 `DataTransfer` 注入译后图片，**无需先保存到本地**
- 所有译后成图统一上传到「产品图片」区，上传后可在产品描述中引用
- 支持原图/译后成图对比、点击放大预览、复制成图（自动转 PNG 写入剪贴板）、批量下载

### 6. 费用看板
- 侧边栏顶部展示「累计已省 / 已翻译图片张数 / 实际成本」
- 单价可在设置中配置：
  - 千问图片单价：默认 `¥0.004/张`
  - 对比单价（传统按次付费）：默认 `¥0.05/张`
- 统计持久化在 `chrome.storage.local`，可一键重置

---

## 界面截图

![一键采集商品图片](store-assets/screenshots/01-collect-images.png)

*一键采集妙手商品图片与商品信息，侧边栏展示全部待翻译图片*

![文本翻译与省钱看板](store-assets/screenshots/02-text-translate-and-savings.png)

*标题 / SKU / 描述本地化翻译，顶部实时显示累计节省与成本*

![批量图片翻译](store-assets/screenshots/03-batch-image-translate.png)

*勾选图片批量翻译，原图与译后成图并排对比*

![图片翻译结果预览](store-assets/screenshots/04-image-translate-result.png)

*译后成图点击放大预览，保留原排版并替换为目标语种*

![一键上传到产品图片](store-assets/screenshots/05-upload-to-product-images.png)

*译后成图直接上传到「产品图片」区，无需保存本地，可在产品描述中引用*

---

## 目录结构

```text
.
├── README.md
├── PRIVACY.md              # 隐私政策（上架需提供公网 URL）
├── STORE_LISTING.md        # Chrome Web Store 上架文案与权限说明
├── store-assets/
│   └── screenshots/        # 产品介绍配图（5 张）
└── extension/
    ├── manifest.json       # MV3 配置
    ├── background.js       # 点击图标打开侧边栏
    ├── api.js              # DeepSeek / 千问 Qwen-MT-Image 直连封装
    ├── content.js          # 消息路由、图片预检
    ├── adapters/
    │   ├── base_adapter.js     # 统一 extract()/fill()/setNativeValue 规范
    │   └── miaoshou_adapter.js # 妙手 ERP 采集/回填/图片上传
    ├── sidepanel.html
    ├── sidepanel.css
    └── sidepanel.js        # 交互、配置、统计、并发、预览、复制/下载
```

---

## 本地安装与使用

1. 打开 `chrome://extensions`，开启「开发者模式」
2. 点击「加载已解压的扩展程序」，选择 `extension/` 目录
3. 打开妙手 ERP 产品编辑页，点击扩展图标打开侧边栏
4. 切到「设置」Tab，填入：
   - DeepSeek API Key（文本翻译）
   - DashScope API Key（千问图片翻译）
   - 可选：自定义 Endpoint / 模型、商品主体保护、费用单价
5. 保存后回到「页面采集模式」：
   - 一键采集当前页面
   - 翻译文本 → 一键回填页面
   - 勾选图片 → 批量翻译选中图片 → 一键上传成图到产品图片

> 首次访问自定义 Endpoint 或图片域名时，Chrome 会按需请求对应域名权限。

---

## Key 与安全说明

- 所有 Key 仅保存在本机 `chrome.storage.local`，扩展不包含任何服务端，不上传 Key
- 阿里云/千问侧建议使用最小权限的 API Key；DeepSeek Key 请设置额度上限
- 扩展仅在用户点击操作时读取当前页面数据，并直接请求 DeepSeek / 千问官方接口

---

## 上架前检查清单

- [x] 扩展图标：`extension/icons/icon16.png`、`icon32.png`、`icon48.png`、`icon128.png`，已在 `manifest.json` 声明 `icons` 与 `action.default_icon`
- [ ] 将 `PRIVACY.md` 内容发布为公网可访问 URL（如 GitHub Pages），填入 Chrome Web Store 隐私政策链接
- [ ] 准备 1~5 张商店截图（1280×800 或 640×400）与 440×280 宣传图
- [ ] 按 `STORE_LISTING.md` 填写商店名称、简介、详细描述、权限用途说明
- [ ] 打包 `extension/` 目录为 zip 上传
- [ ] 首次上架需支付 Chrome Web Store 开发者注册费（一次性 $5）
