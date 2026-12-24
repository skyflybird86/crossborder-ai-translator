/**
 * 前端直连 API：DeepSeek 文本翻译 + 千问 Qwen-MT-Image 图片翻译。
 * Key 从 chrome.storage.local 读取，不写死在代码里。
 */

const CONFIG_KEY = "crossborder_translator_config";

const DEFAULT_CONFIG = {
  deepseekKey: "",
  deepseekBase: "https://api.deepseek.com",
  deepseekModel: "deepseek-chat",
  dashscopeKey: "",
  qwenImageEndpoint: "https://cn-beijing.maas.qianwenaiapi.com/api/v1/services/aigc/image2image/image-synthesis",
  qwenImageModel: "qwen-mt-image-2.0",
  // 默认关闭主体保护：开启后会跳过人物/商品/包装/Logo 上的文字，导致部分文字漏翻
  imageSegment: false,
  // 费用估算：千问图片翻译单价（元/张）与对比的传统按次付费单价（元/张）
  imgUnitCost: 0.004,
  imgRefPrice: 0.05,
  // 演示模式：不调用任何第三方 API，用本地生成的样例结果跑通采集→翻译→回填→上传全链路
  demoMode: false,
  cfgVersion: 2,
};

const LANG_PROFILE = {
  ms: "Bahasa Melayu (Malaysia)",
  th: "ภาษาไทย (Thai)",
  vi: "Tiếng Việt (Vietnamese)",
  id: "Bahasa Indonesia (Indonesian)",
  tl: "Tagalog/Filipino (Philippines)",
  en: "English",
  es: "Español (Spanish)",
  fr: "Français (French)",
  de: "Deutsch (German)",
  pt: "Português (Portuguese/Brazil)",
  ja: "日本語 (Japanese)",
  ko: "한국어 (Korean)",
  ar: "العربية (Arabic)",
  zh: "中文 (Chinese)",
};

async function loadConfig() {
  const obj = await chrome.storage.local.get(CONFIG_KEY);
  const stored = obj[CONFIG_KEY] || {};
  const cfg = { ...DEFAULT_CONFIG, ...stored };
  // 旧版默认开启 imageSegment（主体保护）导致漏翻，迁移为关闭
  if (!stored.cfgVersion || stored.cfgVersion < 2) {
    cfg.imageSegment = false;
    cfg.cfgVersion = 2;
    await chrome.storage.local.set({ [CONFIG_KEY]: cfg });
  }
  return cfg;
}

async function saveConfig(cfg) {
  await chrome.storage.local.set({ [CONFIG_KEY]: { ...DEFAULT_CONFIG, cfgVersion: 2, ...cfg } });
}

function langName(code) {
  return LANG_PROFILE[code] || code;
}

function buildPrompt(title, skus, descText, sourceLang, targetLang, bilingualTitle) {
  const src = langName(sourceLang);
  const tgt = langName(targetLang);
  const titleRule = bilingualTitle && targetLang !== "en"
    ? `输出「${tgt}核心词 + 英语通用词」双语SEO标题（例如：马来语主词 English），总长度≤120字符。`
    : `将产品标题翻译为${tgt}高转化电商标题。控制长度≤120字符，符合当地搜索习惯，突出卖点/材质/适用场景。`;

  return `你是资深跨境电商本土化运营专家。请把以下${src}商品文案翻译并优化为${tgt}本地化版本，严格输出 JSON：
{"title": "...", "skus": ["..."], "desc": "..."}

【Title 规则】${titleRule}
【SKU 规则】SKU 数组长度必须与输入严格一致，逐项翻译为极简${tgt}/英语短词（如尺寸、颜色），并严格保证数组内元素唯一不重名，避免 ERP 保存报错。
【Desc 规则】提炼核心卖点、材质、尺寸、使用场景，输出简洁清晰的 HTML，仅允许使用 <p> 与 <ul><li> 标签，不要输出其他标签，不要输出 markdown。

源语言: ${src}
目标语言: ${tgt}
是否双语标题: ${bilingualTitle}

【原文】
标题: ${title || "(空)"}
SKU: ${JSON.stringify(skus || [])}
描述: ${descText || "(空)"}
`;
}

async function translateTextDirect({ title = "", skus = [], desc_text = "", source_lang = "zh", target_lang = "ms", bilingual_title = false }) {
  const cfg = await loadConfig();
  if (cfg.demoMode) {
    return demoTranslateText({ title, skus, desc_text, target_lang });
  }
  if (!cfg.deepseekKey) throw new Error("请先在「设置」中配置 DeepSeek API Key");

  const base = (cfg.deepseekBase || DEFAULT_CONFIG.deepseekBase).replace(/\/+$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${cfg.deepseekKey}`,
    },
    body: JSON.stringify({
      model: cfg.deepseekModel || "deepseek-chat",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You are a professional e-commerce localization translator. Always output valid JSON only." },
        { role: "user", content: buildPrompt(title, skus, desc_text, source_lang, target_lang, bilingual_title) },
      ],
    }),
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`DeepSeek 请求失败(${res.status})：${text.slice(0, 300)}`);

  let body;
  try {
    body = JSON.parse(text);
  } catch (_) {
    throw new Error("DeepSeek 返回非 JSON：" + text.slice(0, 200));
  }

  let content = body.choices?.[0]?.message?.content || "{}";
  content = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let data;
  try {
    data = JSON.parse(content);
  } catch (_) {
    throw new Error("DeepSeek 输出不是合法 JSON：" + content.slice(0, 200));
  }

  // 兜底：保证 skus 长度与输入一致
  let outSkus = Array.isArray(data.skus) ? data.skus.map(String) : [];
  if (outSkus.length !== (skus || []).length) {
    outSkus = (outSkus.concat((skus || []).map(s => `${s}-${target_lang}`))).slice(0, (skus || []).length);
  }
  // 唯一性去重
  const seen = {};
  const fixed = outSkus.map(s => {
    if (seen[s]) {
      seen[s] += 1;
      return `${s}${seen[s]}`;
    }
    seen[s] = 1;
    return s;
  });

  return {
    title: data.title || "",
    skus: fixed,
    desc: data.desc || "",
  };
}

/* ==================== 千问 Qwen-MT-Image 图片翻译 ==================== */
// qwen-mt-image-2.0 支持 55 种语言；不含 tl（菲律宾语），回退英文
const QWEN_IMAGE_LANG = {
  zh: "zh", th: "th", vi: "vi", id: "id", en: "en",
  es: "es", fr: "fr", de: "de", pt: "pt",
  ja: "ja", ko: "ko", ar: "ar",
  tl: "en",
};

async function fetchWithTimeout(url, options, timeoutMs = 120000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function translateImageDirect({ image_url, image_base64, source_lang = "zh", target_lang = "ms" }) {
  const cfg = await loadConfig();
  if (cfg.demoMode) {
    return demoTranslateImage({ image_url, image_base64, target_lang });
  }
  if (!cfg.dashscopeKey) throw new Error("请先在「设置」中配置 DashScope API Key（千问图片翻译）");
  if (!image_url && !image_base64) throw new Error("image_url 与 image_base64 不能同时为空");

  const targetLang = QWEN_IMAGE_LANG[target_lang] || target_lang;
  const input = {
    source_lang: source_lang || "auto",
    target_lang: targetLang,
    ext: {
      domainHint: "These are product images from a cross-border e-commerce platform. Translate the marketing text accurately and naturally for local shoppers, preserving layout and typography.",
      config: {
        outputFormat: "base64",
        imageSegment: !!cfg.imageSegment,
      },
    },
  };

  if (image_url) {
    input.image_type = "url";
    input.image_url = image_url;
  } else {
    let b64 = image_base64;
    if (b64.startsWith("data:")) b64 = b64.split(",", 1)[1];
    input.image_type = "base64";
    input.image_base64 = b64;
  }

  const endpoint = (cfg.qwenImageEndpoint || DEFAULT_CONFIG.qwenImageEndpoint).trim();
  const payload = {
    model: cfg.qwenImageModel || DEFAULT_CONFIG.qwenImageModel,
    input,
  };
  const headers = {
    "Authorization": `Bearer ${cfg.dashscopeKey}`,
    "Content-Type": "application/json",
  };
  const options = { method: "POST", headers, body: JSON.stringify(payload) };

  let res = await fetchWithTimeout(endpoint, options, 120000);
  if (res.status === 429) {
    await new Promise(r => setTimeout(r, 1500));
    res = await fetchWithTimeout(endpoint, options, 120000);
  }

  const text = await res.text();
  let j;
  try {
    j = JSON.parse(text);
  } catch (_) {
    throw new Error(`千问图片翻译返回非 JSON(${res.status})：${text.slice(0, 300)}`);
  }
  if (!res.ok || j.code) {
    throw new Error(`千问图片翻译失败：${j.code || res.status} ${j.message || text.slice(0, 200)}`);
  }

  const out = j.output || {};
  let translated = "";
  if (out.image_base64) {
    translated = `data:${out.image_mime_type || "image/jpeg"};base64,${out.image_base64}`;
  } else if (out.image_url) {
    translated = out.image_url;
  }
  if (!translated) throw new Error("千问图片翻译未返回图像：" + text.slice(0, 300));

  return {
    original_url: image_url || "(base64)",
    translated_url: translated,
    target_lang_used: targetLang,
    fallback_from_tl: target_lang === "tl",
  };
}

/* ==================== 演示模式（本地生成样例结果，不调用任何外部 API） ==================== */
/**
 * 用途：让首次安装者与商店审核员在未配置 API Key、未登录妙手 ERP 的情况下，
 * 完整体验「采集 → 翻译 → 回填 → 图片翻译 → 一键上传」全链路。
 * 演示结果全部在本地生成，不发起任何网络请求，不产生任何费用。
 */

// 各目标语言的样例文案词根，用于让演示结果看起来像真实的本地化输出
const DEMO_WORDS = {
  ms: { word: "Magnet", note: "Produk magnet还说原文原样返回，仅作演示" },
  th: { word: "แม่เหล็ก", note: "สินค้าแม่เหล็ก ผลิตภัณฑ์คุณภาพ ราคาถูก" },
  vi: { word: "Nam châm", note: "Sản phẩm nam châm chất lượng cao giá tốt" },
  id: { word: "Magnet", note: "Produk magnet berkualitas tinggi harga murah" },
  tl: { word: "Magnet", note: "Magnet na produk na mataas ang kalidad at makatipid" },
  en: { word: "Magnet", note: "High quality magnet product at an affordable price" },
  es: { word: "Imán", note: "Producto de imán de alta calidad a precio económico" },
  fr: { word: "Aimant", note: "Produit aimant de haute qualité à prix avantageux" },
  de: { word: "Magnet", note: "Hochwertiges Magnetprodukt zum günstigen Preis" },
  pt: { word: "Ímã", note: "Produto de ímã de alta qualidade com preço acessível" },
  ja: { word: "マグネット", note: "高品質なマグネット製品、お得な価格" },
  ko: { word: "마그네트", note: "고품질 자석 제품, 합리적인 가격" },
  ar: { word: "مغناطيس", note: "منتج مغناطيسي عالي الجودة بسعر مناسب" },
};

/**
 * 本地生成一段「像样」的译文文本（演示用，不调用模型）。
 */
function demoTranslateText({ title = "", skus = [], desc_text = "", target_lang = "ms" }) {
  const w = DEMO_WORDS[target_lang] || DEMO_WORDS.en;
  const srcTitle = (title || "示例商品标题").trim();
  const demoTitle = `${w.word} ${srcTitle.replace(/[【】\[\]]/g, "").slice(0, 24)} (${w.word})`.trim();

  // SKU 数量严格对齐，且保证唯一（与真实链路的约束一致）
  const seen = {};
  const demoSkus = (skus.length ? skus : ["规格A", "规格B"]).map((s) => {
    const base = `${s} ${w.word}`;
    if (seen[base]) {
      seen[base] += 1;
      return `${base}${seen[base]}`;
    }
    seen[base] = 1;
    return base;
  });

  const desc = `<p>${w.note}</p><ul><li>${w.word} · ${demoSkus.join(" / ")}</li><li>${w.word} · ${
    desc_text ? desc_text.replace(/<[^>]+>/g, " ").trim().slice(0, 40) : "多规格可选"
  }</li></ul>`;

  return { title: demoTitle, skus: demoSkus, desc };
}

/**
 * 本地生成一张「演示译图」：把原图画进 canvas，在底部叠加目标语言标签条。
 * 不发任何网络请求。
 */
async function demoTranslateImage({ image_url, image_base64, target_lang = "ms" }) {
  const w = DEMO_WORDS[target_lang] || DEMO_WORDS.en;

  // 取原图（优先用 base64，其次用 url；url 走 img 加载，失败则用占位图）
  let srcImg = null;
  try {
    if (image_base64) {
      const b64 = image_base64.startsWith("data:") ? image_base64.split(",", 1)[1] : image_base64;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      srcImg = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
    } else if (image_url) {
      srcImg = await loadImageForCanvas(image_url);
    }
  } catch (_) { /* 保持 null，走占位图分支 */ }

  const W = 800;
  const H = srcImg ? Math.round((srcImg.height / srcImg.width) * 800) : 800;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  if (srcImg) {
    ctx.drawImage(srcImg, 0, 0, W, H);
  } else {
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Demo Image", W / 2, H / 2);
  }

  // 底部叠加目标语言标签条，模拟「文字已被替换为目标语种」
  const barH = 56;
  const grad = ctx.createLinearGradient(0, H - barH, 0, H);
  grad.addColorStop(0, "rgba(37,99,235,0)");
  grad.addColorStop(1, "rgba(37,99,235,0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, H - barH, W, barH);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${w.word} · ${target_lang}`, W / 2, H - 18);

  return {
    original_url: image_url || "(base64)",
    translated_url: canvas.toDataURL("image/jpeg", 0.85),
    target_lang_used: target_lang,
    fallback_from_tl: false,
    demo: true,
  };
}

/** 跨域加载图片为可绘制对象（不污染 canvas，失败抛错） */
function loadImageForCanvas(url) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error("演示模式加载原图失败"));
    im.src = url;
  });
}
