/**
 * sidepanel.js —— 交互逻辑：多语种记忆、BYOK 配置、规格预检、并发控制、预览对比、下载/复制。
 * 文本翻译直连 DeepSeek，图片翻译直连阿里云（签名见 api.js）。
 */

/* ===== 全局兜底：所有未捕获错误强制弹窗，杜绝"静默无反应" ===== */
window.addEventListener("unhandledrejection", (e) => {
  const msg = e.reason?.message || String(e.reason);
  alert("[全局捕获-Promise] " + msg);
});
window.addEventListener("error", (e) => {
  alert("[全局捕获-Error] " + (e.message || ""));
});

/* ==================== 常量 ==================== */
const LANGS = [
  { code: "ms", name: "马来语 ms" },
  { code: "th", name: "泰语 th" },
  { code: "vi", name: "越南语 vi" },
  { code: "id", name: "印尼语 id" },
  { code: "tl", name: "菲律宾语 tl" },
  { code: "en", name: "英语 en" },
  { code: "es", name: "西班牙语 es" },
  { code: "fr", name: "法语 fr" },
  { code: "de", name: "德语 de" },
  { code: "pt", name: "葡萄牙语 pt" },
  { code: "ja", name: "日语 ja" },
  { code: "ko", name: "韩语 ko" },
  { code: "ar", name: "阿拉伯语 ar" },
];

const $ = (id) => document.getElementById(id);

/* ==================== 图片放大预览 ==================== */
function openLightbox(src) {
  if (!src) return;
  $("lightboxImg").src = src;
  $("lightbox").classList.remove("hidden");
}
$("lightbox").addEventListener("click", () => {
  $("lightbox").classList.add("hidden");
  $("lightboxImg").src = "";
});

/* ==================== 语言下拉初始化 ==================== */
function fillLangSelect(sel) {
  LANGS.forEach(l => {
    const o = document.createElement("option");
    o.value = l.code; o.textContent = l.name;
    sel.appendChild(o);
  });
}
fillLangSelect($("textTargetLang"));
fillLangSelect($("imgTargetLang"));

/* ==================== 持久化记忆 ==================== */
const STORE_KEY = "crossborder_translator_prefs";
async function loadPrefs() {
  const obj = await chrome.storage.local.get(STORE_KEY);
  const p = obj[STORE_KEY] || {};
  $("sourceLang").value = p.sourceLang || "zh";
  $("textTargetLang").value = p.textTargetLang || "ms";
  $("imgTargetLang").value = p.imgTargetLang || p.textTargetLang || "ms";
  $("bilingualTitle").checked = !!p.bilingualTitle;
}
async function savePrefs() {
  await chrome.storage.local.set({
    [STORE_KEY]: {
      sourceLang: $("sourceLang").value,
      textTargetLang: $("textTargetLang").value,
      imgTargetLang: $("imgTargetLang").value,
      bilingualTitle: $("bilingualTitle").checked,
    },
  });
}
["sourceLang", "textTargetLang", "imgTargetLang", "bilingualTitle"]
  .forEach(id => $(id).addEventListener("change", savePrefs));

// 图片目标默认跟随文本目标
$("textTargetLang").addEventListener("change", () => {
  $("imgTargetLang").value = $("textTargetLang").value;
  savePrefs();
});

/* ==================== 费用统计（省钱看板） ==================== */
const STATS_KEY = "crossborder_translator_stats";
let currentConfig = null;
let stats = { imageCount: 0, textCount: 0 };

async function loadStats() {
  const obj = await chrome.storage.local.get(STATS_KEY);
  stats = { imageCount: 0, textCount: 0, ...(obj[STATS_KEY] || {}) };
  renderStats();
}

async function bumpStats(patch) {
  stats = { ...stats, ...patch };
  await chrome.storage.local.set({ [STATS_KEY]: stats });
  renderStats();
}

function fmtMoney(n) {
  if (!isFinite(n)) return "¥0.00";
  return "¥" + (Math.abs(n) < 0.01 && n !== 0 ? n.toFixed(4) : n.toFixed(2));
}

function renderStats() {
  const unit = Number(currentConfig?.imgUnitCost ?? DEFAULT_CONFIG.imgUnitCost) || 0;
  const ref = Number(currentConfig?.imgRefPrice ?? DEFAULT_CONFIG.imgRefPrice) || 0;
  const count = stats.imageCount || 0;
  const cost = count * unit;
  const saved = Math.max(0, count * (ref - unit));
  const pct = ref > 0 ? Math.max(0, Math.round(((ref - unit) / ref) * 100)) : 0;
  $("statSaved").textContent = fmtMoney(saved);
  $("statImgCount").textContent = count;
  $("statTextCount").textContent = stats.textCount || 0;
  $("statCost").textContent = fmtMoney(cost);
  $("statCompare").textContent = `按千问 ¥${unit}/张，对比传统 ¥${ref}/张，省 ${pct}%`;
}

/* ==================== 配置（BYOK） ==================== */
function updateConfigBadge(cfg) {
  const badge = $("configStatus");
  const demo = cfg.demoMode === true;
  const all = !!(cfg.deepseekKey && cfg.dashscopeKey);
  const partial = !!(cfg.deepseekKey || cfg.dashscopeKey);
  if (demo) {
    badge.textContent = "演示模式";
    badge.className = "badge ok";
    return;
  }
  badge.textContent = all ? "Key 已配置" : (partial ? "Key 未配全" : "未配置 Key");
  badge.className = "badge " + (all ? "ok" : (partial ? "" : "err"));
}

async function loadConfigUI() {
  const cfg = await loadConfig();
  $("cfgDeepseekKey").value = cfg.deepseekKey || "";
  $("cfgDeepseekBase").value = cfg.deepseekBase || "https://api.deepseek.com";
  $("cfgDeepseekModel").value = cfg.deepseekModel || "deepseek-chat";
  $("cfgDashscopeKey").value = cfg.dashscopeKey || "";
  $("cfgQwenEndpoint").value = cfg.qwenImageEndpoint || DEFAULT_CONFIG.qwenImageEndpoint;
  $("cfgQwenModel").value = cfg.qwenImageModel || DEFAULT_CONFIG.qwenImageModel;
  $("cfgImageSegment").checked = cfg.imageSegment === true;
  $("cfgImgUnitCost").value = cfg.imgUnitCost ?? DEFAULT_CONFIG.imgUnitCost;
  $("cfgImgRefPrice").value = cfg.imgRefPrice ?? DEFAULT_CONFIG.imgRefPrice;
  $("cfgDemoMode").checked = cfg.demoMode === true;
  currentConfig = cfg;
  updateConfigBadge(cfg);
  renderStats();
}

async function ensureOriginPermission(originPattern) {
  // 必须在用户点击手势内直接调用 request（已授权时会立即返回 true，不弹窗）
  try {
    const ok = await chrome.permissions.request({ origins: [originPattern] });
    if (ok) return true;
  } catch (_) { /* 无手势或非可选权限，落到 contains 检查 */ }
  const has = await chrome.permissions.contains({ origins: [originPattern] });
  if (has) return true;
  throw new Error("未授权访问 " + originPattern);
}

$("btnSaveConfig").addEventListener("click", async () => {
  try {
    const cfg = {
      deepseekKey: $("cfgDeepseekKey").value.trim(),
      deepseekBase: $("cfgDeepseekBase").value.trim() || "https://api.deepseek.com",
      deepseekModel: $("cfgDeepseekModel").value.trim() || "deepseek-chat",
      dashscopeKey: $("cfgDashscopeKey").value.trim(),
      qwenImageEndpoint: $("cfgQwenEndpoint").value.trim() || DEFAULT_CONFIG.qwenImageEndpoint,
      qwenImageModel: $("cfgQwenModel").value.trim() || DEFAULT_CONFIG.qwenImageModel,
      imageSegment: $("cfgImageSegment").checked,
      imgUnitCost: Number($("cfgImgUnitCost").value) >= 0 ? Number($("cfgImgUnitCost").value) : DEFAULT_CONFIG.imgUnitCost,
      imgRefPrice: Number($("cfgImgRefPrice").value) >= 0 ? Number($("cfgImgRefPrice").value) : DEFAULT_CONFIG.imgRefPrice,
      demoMode: $("cfgDemoMode").checked,
    };
    // 自定义 DeepSeek Base URL（非 deepseek.com）时申请对应域名权限
    try {
      const u = new URL(cfg.deepseekBase);
      if (!u.hostname.endsWith("deepseek.com")) {
        await ensureOriginPermission(u.origin + "/*");
      }
    } catch (_) { /* URL 非法时由后续请求报错 */ }
    // 自定义千问图片翻译 Endpoint 时申请对应域名权限
    try {
      const u = new URL(cfg.qwenImageEndpoint);
      if (u.hostname !== "cn-beijing.maas.qianwenaiapi.com") {
        await ensureOriginPermission(u.origin + "/*");
      }
    } catch (_) { /* URL 非法时由后续请求报错 */ }
    await saveConfig(cfg);
    currentConfig = { ...DEFAULT_CONFIG, ...cfg };
    updateConfigBadge(cfg);
    renderStats();
    alert("配置已保存");
  } catch (e) {
    alert("保存失败：" + e.message);
  }
});

$("btnResetStats").addEventListener("click", async () => {
  if (!confirm("确定重置累计翻译张数与省钱统计？")) return;
  stats = { imageCount: 0, textCount: 0 };
  await chrome.storage.local.set({ [STATS_KEY]: stats });
  renderStats();
});

/* ==================== 数据处理披露与用户同意（Chrome Web Store 醒目披露要求） ==================== */
const CONSENT_KEY = "crossborder_translator_consent";
const PRIVACY_URL = "https://skyflybird86.github.io/crossborder-ai-translator/privacy.html";

async function loadConsent() {
  const obj = await chrome.storage.local.get(CONSENT_KEY);
  return !!obj[CONSENT_KEY];
}

async function saveConsent(accepted) {
  await chrome.storage.local.set({ [CONSENT_KEY]: accepted });
  $("consentGate").classList.toggle("hidden", accepted);
}

async function initConsentGate() {
  $("consentPrivacyLink").href = PRIVACY_URL;
  $("btnConsentAgree").addEventListener("click", async () => {
    await saveConsent(true);
  });
  $("btnConsentDecline").addEventListener("click", async () => {
    await saveConsent(false);
    $("consentGate").classList.remove("hidden");
    alert("未同意数据处理说明，翻译相关功能已停用。你可随时在「设置」中重新查看。");
  });
  const agreed = await loadConsent();
  $("consentGate").classList.toggle("hidden", agreed);
}

/** 翻译类操作前的同意校验：未同意则拦截并弹出披露 */
async function requireConsent() {
  if (await loadConsent()) return true;
  $("consentGate").classList.remove("hidden");
  alert("请先阅读并同意数据处理说明后再使用翻译功能。");
  return false;
}

/* ==================== Tab 切换 ==================== */
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const mode = tab.dataset.mode;
    ["collect", "paste", "settings"].forEach(m => {
      $("mode-" + m).classList.toggle("hidden", m !== mode);
    });
  });
});

/* ==================== 采集 ==================== */
async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

/**
 * 确保 content script 已注入到目标 tab。
 * 先 PING 探测；若失败则用 chrome.scripting.executeScript 主动注入（幂等）。
 */
async function ensureContentScript(tab) {
  const url = tab.url || "";
  if (!/^https?:\/\//.test(url)) {
    throw new Error("当前页面是浏览器内置页（" + url + "），请打开妙手商品编辑页");
  }

  try {
    const pong = await chrome.tabs.sendMessage(tab.id, { type: "PING" });
    if (pong?.pong) return;
  } catch (_) { /* 没注入，继续往下走主动注入 */ }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: false },
      files: [
        "adapters/base_adapter.js",
        "adapters/miaoshou_adapter.js",
        "content.js",
      ],
    });
  } catch (e) {
    throw new Error("内容脚本注入失败：" + e.message +
      "\n（请确认当前是妙手页面，且扩展已在 chrome://extensions 重新加载）");
  }

  try {
    const pong = await chrome.tabs.sendMessage(tab.id, { type: "PING" });
    if (!pong?.pong) throw new Error("注入后 PING 无响应");
  } catch (e) {
    throw new Error("注入完成但仍无法通信：" + e.message);
  }
}

$("btnCollect").addEventListener("click", async () => {
  const btn = $("btnCollect");
  const oldText = btn.textContent;
  btn.textContent = "采集中…";
  btn.disabled = true;
  try {
    const tab = await getActiveTab();
    if (!tab?.id) throw new Error("无法获取当前标签页");

    await ensureContentScript(tab);

    let resp;
    try {
      resp = await chrome.tabs.sendMessage(tab.id, { type: "COLLECT_DATA" });
    } catch (connErr) {
      throw new Error("消息发送失败：" + connErr.message);
    }

    if (!resp?.ok) {
      throw new Error(resp?.reason || "采集失败（未知原因）");
    }
    const d = resp.data;
    $("origTitle").value = d.title || "";
    $("origDesc").value = d.desc_text || "";
    renderSkuInputs(d.skus || []);
    renderImages(d.images || []);
    alert(`采集成功：\n标题 ${d.title ? "✓" : "✗"}，SKU ${(d.skus || []).length} 个，图片 ${(d.images || []).length} 张`);
  } catch (e) {
    alert("采集失败：" + e.message);
  } finally {
    btn.textContent = oldText;
    btn.disabled = false;
  }
});

/* ==================== SKU 渲染 ==================== */
function renderSkuInputs(skus) {
  const box = $("skuList");
  box.innerHTML = "";
  skus.forEach((s, i) => {
    const row = document.createElement("div");
    row.className = "sku-row";
    row.innerHTML = `<input value="${escapeHtml(s)}" data-idx="${i}" class="sku-orig" placeholder="原SKU"/>
                     <input class="sku-trans" placeholder="译文SKU"/>`;
    box.appendChild(row);
  });
}
function getSkuResult() {
  return Array.from(document.querySelectorAll(".sku-trans")).map(i => i.value.trim()).filter(Boolean);
}

/* ==================== 文本翻译（直连 DeepSeek） ==================== */
$("btnTranslateText").addEventListener("click", async () => {
  if (!(await requireConsent())) return;
  const btn = $("btnTranslateText");
  const oldText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "翻译中…";
  try {
    const origSkus = Array.from(document.querySelectorAll(".sku-orig")).map(i => i.value.trim());
    const j = await translateTextDirect({
      title: $("origTitle").value,
      skus: origSkus,
      desc_text: $("origDesc").value,
      source_lang: $("sourceLang").value,
      target_lang: $("textTargetLang").value,
      bilingual_title: $("bilingualTitle").checked,
    });
    $("transTitle").value = j.title || "";
    $("transDesc").value = j.desc || "";
    const transInputs = document.querySelectorAll(".sku-trans");
    (j.skus || []).forEach((s, i) => { if (transInputs[i]) transInputs[i].value = s; });
    await bumpStats({ textCount: (stats.textCount || 0) + 1 });
  } catch (e) {
    alert("翻译失败：" + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
});

/* ==================== 回填页面 ==================== */
$("btnFillBack").addEventListener("click", async () => {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) throw new Error("无法获取当前标签页");
    await ensureContentScript(tab);
    const payload = {
      title: $("transTitle").value,
      skus: getSkuResult(),
      desc: $("transDesc").value,
    };
    const resp = await chrome.tabs.sendMessage(tab.id, { type: "FILL_DATA", payload });
    alert(resp?.ok ? "回填成功" : ("回填失败：" + (resp?.reason || "未知原因")));
  } catch (e) {
    alert("回填失败：" + e.message);
  }
});

/* ==================== 图片列表 + 预检 ==================== */
let imageStore = []; // {url,type,translatedUrl,error}

function renderImages(images) {
  const box = $("imgList");
  box.innerHTML = "";
  imageStore = images.slice(0, 20);
  imageStore.forEach((img, i) => {
    const item = document.createElement("div");
    item.className = "img-item";
    item.innerHTML = `<input type="checkbox" class="chk" data-i="${i}" checked/>
                     <img src="${img.url}"/>`;
    item.querySelector("img").addEventListener("click", () => openLightbox(img.url));
    probeImage(img.url).then(spec => {
      if (spec.error) {
        img.error = spec.error;
        item.classList.add("err");
        const tip = document.createElement("div");
        tip.className = "tip"; tip.textContent = "尺寸不符已跳过";
        item.appendChild(tip);
        item.querySelector(".chk").disabled = true;
      }
    });
    box.appendChild(item);
  });
}

function probeImage(url) {
  return new Promise(resolve => {
    const im = new Image();
    im.onload = () => {
      const w = im.naturalWidth, h = im.naturalHeight;
      let error = null;
      if (w < 15 || h < 15 || w > 8192 || h > 8192) error = "尺寸不符";
      else if (Math.max(w / h, h / w) >= 10) error = "长宽比超限";
      resolve({ width: w, height: h, error });
    };
    im.onerror = () => resolve({ error: "加载失败" });
    im.src = url;
  });
}

/* ==================== 全选 / 取消全选 ==================== */
function setAllImgChecked(checked) {
  document.querySelectorAll(".chk:not(:disabled)").forEach(cb => { cb.checked = checked; });
}
$("btnSelectAllImg").addEventListener("click", () => setAllImgChecked(true));
$("btnUnselectAllImg").addEventListener("click", () => setAllImgChecked(false));

/* ==================== 批量图片翻译（并发2，直连千问） ==================== */
$("btnTranslateImg").addEventListener("click", async () => {
  if (!(await requireConsent())) return;
  const checked = Array.from(document.querySelectorAll(".chk:checked:not(:disabled)"))
    .map(cb => imageStore[+cb.dataset.i]);
  if (!checked.length) { alert("请先勾选图片"); return; }

  const btn = $("btnTranslateImg");
  const oldText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "翻译中…";
  try {
    await runWithConcurrency(checked, 2, async (img) => {
      try {
        const j = await translateImageDirect({
          image_url: img.url,
          source_lang: $("sourceLang").value,
          target_lang: $("imgTargetLang").value,
        });
        img.translatedUrl = j.translated_url;
      } catch (e) {
        img.error = e.message;
      }
    });
    renderCompare();
    const failed = checked.filter(i => !i.translatedUrl);
    const successCount = checked.length - failed.length;
    if (successCount > 0) {
      await bumpStats({ imageCount: (stats.imageCount || 0) + successCount });
    }
    const tlNote = $("imgTargetLang").value === "tl" ? "\n注意：qwen-mt-image-2.0 不支持菲律宾语 tl，已回退为英语 en" : "";
    if (failed.length) {
      alert(`完成：成功 ${checked.length - failed.length}，失败 ${failed.length}\n首个错误：${failed[0].error || "未知"}${tlNote}`);
    } else if (tlNote) {
      alert(`完成：成功 ${checked.length} 张${tlNote}`);
    }
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
});

async function runWithConcurrency(items, limit, worker) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await worker(cur);
    }
  });
  await Promise.all(workers);
}

function renderCompare() {
  const box = $("imgList");
  imageStore.forEach((img, i) => {
    if (!img.translatedUrl) return;
    const host = box.children[i];
    if (!host) return;
    host.querySelector(".compare")?.remove();
    const cmp = document.createElement("div");
    cmp.className = "compare";
    const orig = document.createElement("img"); orig.src = img.url;
    orig.addEventListener("click", () => openLightbox(img.url));
    const trans = document.createElement("img"); trans.src = img.translatedUrl;
    trans.addEventListener("click", () => openLightbox(img.translatedUrl));
    cmp.append(orig, trans);
    host.appendChild(cmp);
  });
}

/* ==================== 复制 / 下载 ==================== */
// Chrome 剪贴板只支持 PNG，其它格式（如千问返回的 JPEG）先转 PNG
async function blobToPngBlob(blob) {
  if (blob.type === "image/png") return blob;
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext("2d").drawImage(bmp, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => b ? resolve(b) : reject(new Error("PNG 转换失败")), "image/png");
  });
}

async function copyImageToClipboard(url) {
  if (!url.startsWith("data:")) {
    try {
      await ensureOriginPermission(new URL(url).origin + "/*");
    } catch (_) { /* 拿不到权限则让 fetch 报错 */ }
  }
  const blob = await (await fetch(url)).blob();
  const pngPromise = blobToPngBlob(blob);
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": pngPromise })]);
  } catch (e) {
    const png = await pngPromise;
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  }
}

$("btnCopyAllImg").addEventListener("click", async () => {
  try {
    const done = imageStore.filter(i => i.translatedUrl);
    if (!done.length) { alert("暂无成图可复制"); return; }
    await copyImageToClipboard(done[0].translatedUrl);
    alert(`已复制第1张成图（共${done.length}张，请逐张复制或批量下载）`);
  } catch (e) {
    alert("复制失败：" + e.message);
  }
});

/* ==================== 一键上传成图到 ERP 页面 ==================== */
$("btnUploadAllImg").addEventListener("click", async () => {
  const done = imageStore.filter(i => i.translatedUrl);
  if (!done.length) { alert("暂无成图可上传"); return; }
  const btn = $("btnUploadAllImg");
  const oldText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "上传中…";
  try {
    const tab = await getActiveTab();
    if (!tab?.id) throw new Error("无法获取当前标签页");
    await ensureContentScript(tab);

    const files = done.map((img, idx) => ({
      dataUrl: img.translatedUrl,
      filename: `translated_${idx + 1}`,
    }));
    const resp = await chrome.tabs.sendMessage(tab.id, {
      type: "UPLOAD_IMAGES",
      payload: { files },
    });
    if (!resp?.ok) throw new Error("产品图片上传失败：" + (resp?.reason || "未知原因"));
    alert(`已提交到产品图片上传队列：${files.length} 张\n请等待 ERP 上传完成，之后可在产品描述中引用`);
  } catch (e) {
    alert("上传失败：" + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = oldText;
  }
});

$("btnDownloadAllImg").addEventListener("click", async () => {
  const done = imageStore.map((img, i) => ({ img, i })).filter(x => x.img.translatedUrl);
  if (!done.length) { alert("暂无成图可下载"); return; }
  for (const { img, i } of done) {
    try {
      if (!img.translatedUrl.startsWith("data:")) {
        await ensureOriginPermission(new URL(img.translatedUrl).origin + "/*").catch(() => {});
      }
      const blob = await (await fetch(img.translatedUrl)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `translated_${i}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    } catch (_) {
      window.open(img.translatedUrl, "_blank");
    }
  }
});

/* ==================== 快捷粘贴模式 ==================== */
$("btnPasteTranslate").addEventListener("click", async () => {
  if (!(await requireConsent())) return;
  try {
    const j = await translateTextDirect({
      title: $("pasteText").value, skus: [], desc_text: "",
      source_lang: $("sourceLang").value, target_lang: $("textTargetLang").value,
      bilingual_title: $("bilingualTitle").checked,
    });
    $("pasteResult").value = (j.title || "") + (j.desc ? "\n\n" + j.desc : "");
  } catch (e) {
    $("pasteResult").value = "失败：" + e.message;
    alert("翻译失败：" + e.message);
  }
});

// 图片粘贴
let pasteImgBase64 = null;
$("pasteImgZone").addEventListener("click", () => $("pasteImgZone").focus());
$("pasteImgPreview").addEventListener("click", () => openLightbox($("pasteImgPreview").src));
document.addEventListener("paste", (e) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const it of items) {
    if (it.type.startsWith("image/")) {
      const blob = it.getAsFile();
      const reader = new FileReader();
      reader.onload = () => {
        pasteImgBase64 = reader.result.split(",")[1];
        const prev = $("pasteImgPreview");
        prev.src = reader.result; prev.classList.remove("hidden");
      };
      reader.readAsDataURL(blob);
      break;
    }
  }
});

$("btnPasteImgTranslate").addEventListener("click", async () => {
  if (!(await requireConsent())) return;
  if (!pasteImgBase64) { alert("请先 Ctrl+V 粘贴图片"); return; }
  try {
    const j = await translateImageDirect({
      image_base64: pasteImgBase64,
      source_lang: $("sourceLang").value,
      target_lang: $("imgTargetLang").value,
    });
    $("pasteImgPreview").src = j.translated_url;
    $("btnCopyPasteImg").dataset.url = j.translated_url;
    await bumpStats({ imageCount: (stats.imageCount || 0) + 1 });
    if (j.fallback_from_tl) alert("注意：qwen-mt-image-2.0 不支持菲律宾语 tl，已回退为英语 en");
  } catch (e) {
    alert("失败：" + e.message);
  }
});

$("btnCopyPasteImg").addEventListener("click", async () => {
  try {
    const url = $("btnCopyPasteImg").dataset.url;
    if (!url) { alert("暂无成图"); return; }
    await copyImageToClipboard(url);
    alert("已复制成图");
  } catch (e) {
    alert("复制失败：" + e.message);
  }
});

/* ==================== 工具 ==================== */
function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* ==================== 启动 ==================== */
loadPrefs();
loadConfigUI();
loadStats();
initConsentGate();
