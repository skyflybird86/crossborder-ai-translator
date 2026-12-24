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
