/**
 * content.js —— 根据当前 URL 自动匹配 Adapter，并监听 sidepanel 消息。
 * 提供：采集(extract)、回填(fill)、图片预检等能力。
 */

// 注册所有可用适配器
const ADAPTERS = [window.MiaoshouAdapter].filter(Boolean);

function getAdapter() {
  const A = ADAPTERS.find(cls => cls.match(window.location));
  return A ? new A() : null;
}

/* ---------- 图片规格预检（前端第一道校验） ---------- */
function validateImageSpec({ width, height, size }) {
  const errs = [];
  const minDim = 15, maxDim = 8192;
  if (width && (width < minDim || width > maxDim)) errs.push("宽度超出15~8192px");
  if (height && (height < minDim || height > maxDim)) errs.push("高度超出15~8192px");
  if (width && height) {
    const ratio = Math.max(width / height, height / width);
    if (ratio >= 10) errs.push("长宽比超限(≥10:1)");
  }
  if (size && size > 10 * 1024 * 1024) errs.push("超过10MB");
  return errs;
}

/* ---------- 消息路由：供 sidepanel 通过 chrome.tabs.sendMessage 调用 ----------
 * 幂等保护：content script 可能被 sidepanel 通过 chrome.scripting.executeScript 重复注入，
 * 必须保证 onMessage listener 只注册一次，否则同一消息会被响应多次。
 */
if (!window.__crossborderTranslatorLoaded) {
  window.__crossborderTranslatorLoaded = true;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const adapter = getAdapter();

  if (msg?.type === "COLLECT_DATA") {
    if (!adapter) {
      sendResponse({ ok: false, reason: "当前页面未适配，请使用快捷粘贴模式" });
      return false;
    }
    try {
      const data = adapter.extract();
      sendResponse({ ok: true, data });
    } catch (e) {
      sendResponse({ ok: false, reason: String(e?.stack || e) });
    }
    return false;
  }

  if (msg?.type === "FILL_DATA") {
    if (!adapter) {
      sendResponse({ ok: false, reason: "当前页面未适配" });
      return false;
    }
    try {
      adapter.fill(msg.payload);
      sendResponse({ ok: true });
    } catch (e) {
      sendResponse({ ok: false, reason: String(e?.stack || e) });
    }
    return false;
  }

  if (msg?.type === "UPLOAD_IMAGES") {
    if (!adapter || !adapter.uploadImages) {
      sendResponse({ ok: false, reason: "当前页面未适配图片上传" });
      return false;
    }
    (async () => {
      try {
        await adapter.uploadImages(msg.payload);
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false, reason: String(e?.message || e) });
      }
    })();
    return true; // 异步响应
  }

  if (msg?.type === "VALIDATE_IMAGE") {
    sendResponse({ ok: true, errors: validateImageSpec(msg.spec) });
    return false;
  }

  // 探针：让 sidepanel 能确认 content script 是否存活
  if (msg?.type === "PING") {
    sendResponse({ ok: true, pong: true, url: location.href, hasAdapter: !!adapter });
    return false;
  }

  return false;
});
}
