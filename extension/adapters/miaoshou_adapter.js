/**
 * 妙手 ERP 产品编辑页适配器（首发平台）。
 *
 * 页面结构关键点（基于实际 DOM 分析）：
 *  - 标题：语义锚点 label 文本「产品标题」→ 同级 .jx-form-item__content 内的 input.jx-input__inner
 *  - 描述：TinyMCE 6 富文本，<textarea id="tinymceId_*"> + 渲染 iframe #tinymceId_*_ifr
 *  - SKU：销售属性区 .sku-item 行，规格值在 .sku-value-box 内的输入框
 *  - 主图：.main-image-list / .image-list 容器内的 <img>（取高清 URL）
 *
 * 采集策略：全部用语义锚点（label 文本）定位，禁止写死带哈希的 class。
 */
class MiaoshouAdapter extends window.BaseAdapter {
  static match(location) {
    // 只要是妙手域就先匹配，具体有没有采集到内容由 extract() 决定
    return location.host.includes("91miaoshou.com");
  }

  /* ---------- 工具：通过 label 文本找到表单项（排除批量关键词等非目标字段） ---------- */
  _findFormItemByLabel(labelText, inputFilter) {
    const labels = document.querySelectorAll(".jx-form-item__label, label, .el-form-item__label");
    for (const lab of labels) {
      const direct = Array.from(lab.childNodes)
        .filter(n => n.nodeType === 3)
        .map(n => n.textContent.trim())
        .join("");
      if (direct.includes(labelText) || lab.textContent.trim().startsWith(labelText)) {
        const item = lab.closest(".jx-form-item, .el-form-item, [class*=form-item]");
        if (!item) continue;
        if (inputFilter) {
          const input = item.querySelector("input.jx-input__inner, input[type=text]");
          if (!inputFilter(input)) continue;
        }
        return item;
      }
    }
    return null;
  }

  /* ---------- 标题 ---------- */
  _getTitleInput() {
    // 页面存在两个「产品标题」锚点：第一个是批量关键词输入（modelvaluegroup=",multi"），必须排除
    const isRealTitle = (input) => {
      if (!input) return false;
      if (input.hasAttribute("modelvaluegroup")) return false;
      if ((input.placeholder || "").includes("逗号")) return false;
      return true;
    };
    const item = this._findFormItemByLabel("产品标题", isRealTitle);
    if (item) {
      return item.querySelector("input.jx-input__inner, input[type=text]");
    }
    // 兜底：直接找 maxlength=255 的标题输入框
    return document.querySelector('input.jx-input__inner[maxlength="255"]');
  }

  /* ---------- 描述（TinyMCE） ---------- */
  _getDescEditor() {
    const item = this._findFormItemByLabel("产品描述");
    const textarea = document.querySelector('textarea[id^="tinymceId_"]');
    const iframe = document.querySelector('iframe[id^="tinymceId_"][id$="_ifr"]');
    return { item, textarea, iframe };
  }

  /* ---------- SKU 规格值 ---------- */
  _getSkuInputs() {
    // 销售属性/SKU信息 pane
    const pane = Array.from(document.querySelectorAll(".scroll-menu-pane"))
      .find(p => /销售属性/.test(p.textContent));
    if (!pane) return [];
    // 规格选项名称输入框（真实结构：.sale-attribute-value-item > input[placeholder="请输入选项名称"]）
    let inputs = Array.from(pane.querySelectorAll(".sale-attribute-value-item input.jx-input__inner"));
    if (!inputs.length) {
      inputs = Array.from(pane.querySelectorAll('input[placeholder="请输入选项名称"]'));
    }
    if (!inputs.length) {
      // 兼容旧版/其它结构
      inputs = Array.from(pane.querySelectorAll(".sku-value-box input, .attribute-value input"));
    }
    return inputs;
  }

  /* ---------- 主图 ---------- */
  _getMainImages() {
    // 真实结构：产品图片 pane 下的 .product-picture-list
    const containers = document.querySelectorAll(
      ".product-picture-list, .main-image-list, .image-list, [class*=main-image]"
    );
    const urls = new Set();
    containers.forEach(c => {
      c.querySelectorAll("img").forEach(img => {
        let src = img.currentSrc || img.src || img.getAttribute("data-src") || "";
        if (!src || src.startsWith("data:")) return;
        // alicdn 缩略图后缀 ...jpg_.webp → 还原为原图 ...jpg
        src = src.replace(/_\.(webp|jpg|jpeg|png)$/i, "");
        urls.add(src);
      });
    });
    return Array.from(urls).map(url => ({ url, type: "main" }));
  }

  /* ================= 采集 ================= */
  extract() {
    const titleInput = this._getTitleInput();
    const { textarea, iframe } = this._getDescEditor();

    // 描述纯文本：优先读 iframe body，兜底读 textarea value
    let descText = "";
    let descImgs = [];
    try {
      if (iframe?.contentDocument?.body) {
        descText = iframe.contentDocument.body.innerText || "";
        descImgs = Array.from(iframe.contentDocument.body.querySelectorAll("img"))
          .map(i => ({ url: i.src, type: "desc" }))
          .filter(i => i.url && !i.url.startsWith("data:"));
      }
    } catch (_) { /* cross-origin iframe，忽略 */ }
    if (!descText && textarea) {
      const div = document.createElement("div");
      div.innerHTML = textarea.value || "";
      descText = div.innerText || div.textContent || "";
    }

    const skuInputs = this._getSkuInputs();

    // 图片按 URL 去重（主图优先）
    const seen = new Set();
    const images = [];
    [...this._getMainImages(), ...descImgs].forEach(img => {
      if (!img.url || seen.has(img.url)) return;
      seen.add(img.url);
      images.push(img);
    });

    return {
      platform: "miaoshou",
      title: titleInput?.value?.trim() || "",
      skus: skuInputs.map(i => i.value?.trim()).filter(Boolean),
      desc_text: descText.trim(),
      images,
    };
  }

  /* ================= 回填 ================= */
  fill({ title, skus, desc }) {
    // 1) 标题
    const titleInput = this._getTitleInput();
    if (title && titleInput) this.setNativeValue(titleInput, title);

    // 2) SKU 规格值（长度一致按序回填）
    if (Array.isArray(skus) && skus.length) {
      const skuInputs = this._getSkuInputs();
      skus.forEach((val, i) => {
        if (skuInputs[i]) this.setNativeValue(skuInputs[i], val);
      });
    }

    // 3) 描述：回填 TinyMCE（保留原有图片，仅替换文字部分）
    if (desc) {
      const { textarea, iframe } = this._getDescEditor();
      const body = iframe?.contentDocument?.body;
      let finalHtml = desc;

      if (body && body.querySelector("img")) {
        this._replaceDescTextKeepImages(body, desc);
        finalHtml = body.innerHTML;
      } else if (body) {
        body.innerHTML = desc;
        finalHtml = desc;
      }

      if (textarea) {
        this.setNativeValue(textarea, finalHtml);
        // 通知 Vue 层同步（妙手监听 textarea 变化）
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        textarea.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  }

  /**
   * 描述回填时保留原有图片，只替换文字块。
   * 将原描述中的文本块（p/li/div 等叶子块）按顺序替换为译文文本块，
   * 图片节点原样保留；译文多出的块追加到末尾。
   */
  _replaceDescTextKeepImages(body, translatedHtml) {
    const blockSel = "p, li, h1, h2, h3, h4, h5, h6, div, blockquote, td, th";
    const isLeafBlock = (el) => !el.querySelector(blockSel);

    const trans = document.createElement("div");
    trans.innerHTML = translatedHtml || "";
    // 若模型输出纯文本（无标签），按行包成 <p>
    if (!trans.querySelector(blockSel) && trans.textContent.trim()) {
      trans.innerHTML = trans.textContent.split(/\n+/).map(l => `<p>${l}</p>`).join("");
    }
    const tBlocks = Array.from(trans.querySelectorAll(blockSel))
      .filter(el => el.textContent.trim() && isLeafBlock(el));

    const oBlocks = Array.from(body.querySelectorAll(blockSel))
      .filter(el => el.textContent.trim() && isLeafBlock(el));

    // 原描述没有任何块级标签（纯文本 + 图片）时，清除直接文本节点后追加译文块
    if (!oBlocks.length && tBlocks.length) {
      Array.from(body.childNodes).forEach(n => {
        if (n.nodeType === 3 && n.textContent.trim()) n.remove();
      });
      tBlocks.forEach(b => body.appendChild(b.cloneNode(true)));
      return;
    }

    oBlocks.forEach((el, i) => {
      // 保留该块内原有的图片
      const imgs = Array.from(el.querySelectorAll("img")).map(img => img.cloneNode(true));
      el.innerHTML = i < tBlocks.length ? tBlocks[i].innerHTML : "";
      imgs.forEach(img => el.appendChild(img));
    });

    // 译文多出的文本块追加到描述末尾
    for (let i = oBlocks.length; i < tBlocks.length; i++) {
      body.appendChild(tBlocks[i].cloneNode(true));
    }
  }

  /* ================= 上传成图到 ERP 页面上传队列 ================= */
  _isVisible(el) {
    if (!el) return false;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || st.opacity === "0") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  _isVideoInput(input) {
    if (!input) return false;
    if (input.closest(".hidden-video-upload")) return true;
    const accept = (input.getAttribute("accept") || "").toLowerCase();
    const name = (input.getAttribute("name") || "").toLowerCase();
    return accept.includes("mp4") || accept.includes("video") || accept.includes("mov") || name === "video";
  }

  _findVisibleUploadInput() {
    // 菜单结构：<div class="el-upload"><div class="dropdown-btns-item">本地上传</div><input type="file" ...></div>
    // 通过可见的「本地上传」文本向上找最近的 file input，不依赖菜单容器 class。
    // 排除「产品视频」区域的隐藏上传框，避免把图片写进视频上传框。
    const labels = Array.from(document.querySelectorAll("div, span, li, button"))
      .filter(el => el.children.length === 0 && (el.textContent || "").trim() === "本地上传");
    for (const lab of labels) {
      if (lab.closest(".hidden-video-upload")) continue;
      if (!this._isVisible(lab)) continue;

      let input = null;
      let node = lab;
      for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
        const found = node.querySelector && node.querySelector('input[type="file"]');
        if (found) { input = found; break; }
      }
      if (!input || this._isVideoInput(input)) continue;
      return input;
    }

    // 兜底：仅有一个父容器可见的非视频 file input 时直接使用
    const candidates = Array.from(document.querySelectorAll('input[type="file"]')).filter(i => {
      if (this._isVideoInput(i)) return false;
      return i.parentElement && this._isVisible(i.parentElement);
    });
    if (candidates.length === 1) return candidates[0];
    return null;
  }

  _findAddImageTile(root) {
    const scope = root || document;
    const all = Array.from(scope.querySelectorAll(".add-image-box"));
    const withText = all.filter(el => /添加新图片/.test(el.textContent || ""));
    const visible = withText.find(el => this._isVisible(el));
    return visible || withText[0] || all[0] || null;
  }

  _diagUpload(tile) {
    const labels = Array.from(document.querySelectorAll("div, span, li, button"))
      .filter(el => el.children.length === 0 && /本地上传/.test((el.textContent || "").trim()))
      .map(el => {
        let input = null, node = el;
        for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
          const f = node.querySelector && node.querySelector('input[type="file"]');
          if (f) { input = f; break; }
        }
        return `"${el.textContent.trim()}" vis=${this._isVisible(el)} video=${!!el.closest(".hidden-video-upload")} accept=${input?.getAttribute("accept") || ""} name=${input?.getAttribute("name") || ""}`;
      });
    const inputs = Array.from(document.querySelectorAll('input[type="file"]')).map(i =>
      `accept=${i.getAttribute("accept") || ""},name=${i.getAttribute("name") || ""},video=${this._isVideoInput(i)},parentVis=${i.parentElement ? this._isVisible(i.parentElement) : false}`
    );
    return `tileVis=${this._isVisible(tile)}; labels=[${labels.join(" | ")}]; inputs=[${inputs.join(" | ")}]`.slice(0, 700);
  }

  _dataUrlToBlob(dataUrl) {
    const [head, b64] = String(dataUrl).split(",");
    const mime = (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  async _openUploadMenu(tile) {
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    let input = this._findVisibleUploadInput();
    if (input) return input;

    const triggers = [
      // 1) 普通 click
      () => tile.click(),
      // 2) hover 触发（部分 jx-tooltip 组件用 mouseenter）
      () => {
        tile.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
        tile.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
        tile.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }));
      },
      // 3) pointer 事件（部分组件监听 pointerdown/pointerenter）
      () => {
        const opts = { bubbles: true, cancelable: true };
        if (typeof PointerEvent !== "undefined") {
          tile.dispatchEvent(new PointerEvent("pointerenter", opts));
          tile.dispatchEvent(new PointerEvent("pointerdown", opts));
          tile.dispatchEvent(new PointerEvent("pointerup", opts));
        }
      },
      // 4) 点内部子元素 + 完整 mousedown/up/click 序列
      () => {
        const child = tile.querySelector(".add-image-box-content") || tile;
        child.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        child.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        child.click();
      },
      // 5) 点底部文字
      () => {
        const footer = tile.querySelector(".add-image-box-footer") || tile;
        footer.click();
      },
    ];

    for (const trigger of triggers) {
      trigger();
      await sleep(300);
      input = this._findVisibleUploadInput();
      if (input) return input;
    }
    return null;
  }

  async _closeUploadMenu() {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, which: 27, bubbles: true }));
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    document.body.click();
    await new Promise(r => setTimeout(r, 200));
  }

  async uploadImages({ files } = {}) {
    if (!Array.isArray(files) || !files.length) throw new Error("没有可上传的图片");
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    // 统一上传到「产品图片」区（主图），便于产品描述中引用
    const list = document.querySelector(".product-picture-list");
    const tile = list ? this._findAddImageTile(list) : null;
    if (!tile) throw new Error("未找到产品图片「添加新图片」入口");

    // 关闭可能残留的其它区域菜单，避免误用其文件输入框
    if (this._findVisibleUploadInput()) await this._closeUploadMenu();

    // 打开下拉菜单并定位「本地上传」的文件 input
    let input = await this._openUploadMenu(tile);
    if (!input) {
      const diag = this._diagUpload(tile);
      throw new Error("未能打开产品图片上传菜单，请确认产品图片区「添加新图片」可见后重试（诊断：" + diag + "）");
    }

    // 写入 FileList 并触发 change，Element UI 会走「本地上传」逻辑
    const dt = new DataTransfer();
    files.forEach((f, i) => {
      const blob = this._dataUrlToBlob(f.dataUrl);
      const mime = blob.type || "image/jpeg";
      const ext = mime.includes("png") ? "png" : "jpg";
      const base = (f.filename || `translated_${i + 1}`).replace(/\.[^.]+$/, "");
      dt.items.add(new File([blob], `${base}.${ext}`, { type: mime }));
    });
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));

    // 关闭菜单，避免影响下一次上传
    await sleep(200);
    await this._closeUploadMenu();
  }
}

window.MiaoshouAdapter = MiaoshouAdapter;
