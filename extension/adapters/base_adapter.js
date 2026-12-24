/**
 * 通用站点适配器基类 —— 定义统一的 extract() 与 fill() 接口规范。
 * 所有平台适配器（妙手/亚马逊/Shopee/1688…）均需继承并实现。
 */
class BaseAdapter {
  /**
   * @param {URL} location 当前页面 location
   * @returns {boolean} 是否匹配当前平台
   */
  static match(location) {
    return false;
  }

  /**
   * 从页面采集统一数据结构
   * @returns {{platform:string, title:string, skus:string[], desc_text:string, images:{url:string,type:string}[]}}
   */
  extract() {
    throw new Error("extract() 未实现");
  }

  /**
   * 将翻译结果安全回填到页面表单
   * @param {{title:string, skus:string[], desc:string}} data
   */
  fill(data) {
    throw new Error("fill() 未实现");
  }

  /**
   * Vue/React 安全赋值：通过原型链 setter 写入并派发 input/change 事件
   * @param {HTMLInputElement|HTMLTextAreaElement} el
   * @param {string} value
   */
  setNativeValue(el, value) {
    if (!el) return;
    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

window.BaseAdapter = BaseAdapter;
