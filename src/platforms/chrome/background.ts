/** The planet needs room, so it opens in its own tab rather than a popup. */
chrome.action.onClicked.addListener(() => {
  void chrome.tabs.create({ url: chrome.runtime.getURL("index.html") });
});
