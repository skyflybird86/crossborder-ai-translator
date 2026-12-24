// 点击扩展图标时，在当前 tab 打开侧边栏
chrome.runtime.onInstalled.addListener(() => {
  console.log("[crossborder-translator] installed");
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab?.windowId !== undefined) {
    await chrome.sidePanel.open({ windowId: tab.windowId });
  }
});
