// Code by Sunwan
//

const lazy = {};

ChromeUtils.defineESModuleGetters(lazy, {
  SearchService: "moz-src:///toolkit/components/search/SearchService.sys.mjs",
});

var { easyDragUtils } = ChromeUtils.importESModule("chrome://easydragtogo/content/utils.mjs");

var easyDragSettings = {

  targets: ['text', 'link', 'img'],
  direction: ['any', 'right', 'left', 'up', 'down'],

  //进入 “配置”界面，设置扩展   
  //R:search-问问-fg
  onLoad: function (bindEvents) {
    for (var tag of this.targets) {
      var gesture = easyDragUtils.getGesture(tag);
      var dirDom = document.getElementById('direction-' + tag);   //这个是拖拽方向（如：向上、向下）
      if (!dirDom) continue;
      var sIndex = easyDragUtils.gestureModes.indexOf(gesture.mode);
      if (sIndex == -1) sIndex = 4;

      dirDom._selectedIndex = sIndex;

      for (var d in easyDragUtils.gestureDirections) {  //循环5种方向设置，分别加载设置
        var aMenu = document.getElementById(tag + '-edg-' + this.direction[d]);
        if (!aMenu) continue;
        this.setSearchEngine(aMenu, gesture.actions[easyDragUtils.gestureDirections[d]] || "do-nothing");
      }
    }

    for (let folder = 1; folder <= 4; folder++) {
      const suffix = folder == 1 ? "" : "_" + folder;
      if (bindEvents) document.getElementById("imgSaveFloder-browserButton" + suffix)?.addEventListener("command", () => this.browseDir(suffix));
      document.getElementById("imgSaveFloder-text" + suffix).value = easyDragUtils.getDownloadFolder(folder);
    }
    if (bindEvents) document.getElementById("myDefault")?.addEventListener("command", () => this.rstDefault());
    if (bindEvents) document.getElementById("myAccept")?.addEventListener("command", () => this.onAccept());

    this.setSearchEngine(document.getElementById("textFromContentOuter"), easyDragUtils.getPref("fromContentOuter.text", "search-d-fg"));
    document.getElementById("linkFromContentOuter")._selectedItem =
      easyDragUtils.getPref("fromContentOuter.link", "link-fg");
    document.getElementById("saveDomainName").checked = easyDragUtils.getPref("saveDomainName", true);
    document.getElementById("saveByDatetime").checked = easyDragUtils.getPref("saveByDatetime", true);
    document.getElementById("EasydragtogoTimeout-text").value = easyDragUtils.getPref("timeout", 1);
    document.getElementById("FirefoxTabOpen").checked = easyDragUtils.getPref("FirefoxTabOpen", true);
    document.getElementById("dragtogoEmailSearch").checked = easyDragUtils.getPref("dragtogoEmailSearch", true);
  },


  //保存设置方法
  onAccept: function () {
    for (var tag of this.targets) {
      var dirDom = document.getElementById('direction-' + tag);
      if (!dirDom) continue;

      var actions = {};
      for (var d in this.direction) {
        var aMenu = document.getElementById(tag + '-edg-' + this.direction[d]);
        if (aMenu) actions[easyDragUtils.gestureDirections[d]] = this.getAction(aMenu);
      }

      //保存所有方向设置
      easyDragUtils.setGesture(tag, { mode: easyDragUtils.gestureModes[dirDom._selectedIndex], actions });
    }

    easyDragUtils.setPref("fromContentOuter.text", this.getAction(document.getElementById("textFromContentOuter")));
    easyDragUtils.setPref("fromContentOuter.link", document.getElementById("linkFromContentOuter")._selectedItem);
    easyDragUtils.setPref("saveDomainName", document.getElementById("saveDomainName").checked);
    easyDragUtils.setPref("saveByDatetime", document.getElementById("saveByDatetime").checked);
    for (var folder = 1; folder <= 4; folder++) {
      easyDragUtils.setPref("img.folder" + (folder == 1 ? "" : folder), document.getElementById("imgSaveFloder-text" + (folder == 1 ? "" : "_" + folder)).value);
    }
    easyDragUtils.setPref("timeout", parseInt(document.getElementById("EasydragtogoTimeout-text").value));
    easyDragUtils.setPref("FirefoxTabOpen", document.getElementById("FirefoxTabOpen").checked);
    easyDragUtils.setPref("dragtogoEmailSearch", document.getElementById("dragtogoEmailSearch").checked);
  },

  rstDefault: function () {
    var prefNames = easyDragUtils.pref.getChildList("", {});
    for (var aPref of prefNames) {
      if (aPref.indexOf("custom.") != 0)
        try { easyDragUtils.pref.clearUserPref(aPref); } catch (e) { }
    }

    this.onLoad();
  },

  browseDir: function (browseDirNo) {
    var GetbrowseDirid = "imgSaveFloder-text" + browseDirNo;
    var dirDom = document.getElementById(GetbrowseDirid);
    var picker = Components.interfaces.nsIFilePicker;
    var fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(picker);

    fp.init(window.browsingContext, null, picker.modeGetFolder);

    try {
      var dir = Components.classes["@mozilla.org/file/local;1"]
        .createInstance(Components.interfaces.nsIFile);
      dir.initWithPath(dirDom.value);
      fp.displayDirectory = dir;
    } catch (e) { }

    fp.open(a => {
      if (a == picker.returnOK)
        dirDom.value = fp.file.path;
    });
  },

  getAction: function (menu) {
    const action = menu._selectedItem;
    const [, , name, mode] = easyDragUtils.searchAction.exec(action) || [];
    if (!mode || name) return action;
    const engine = menu._engine;
    return "search" + (engine.startsWith("=") ? engine : "-" + engine) + "-" + mode;
  },

  setSearchEngine: function (menu, act) {
    const [, prefix, name = "c", action] = easyDragUtils.searchAction.exec(act) || [];
    menu._selectedItem = action ? "search-" + action : act;
    if (action) menu._engine = prefix == "=" ? "=" + name : name == "c" || name == "d" ? name : this.engineValue(name);
  },

  engineValue: function (name) {
    // XUL treats a bare "*" as a wildcard when selecting a menu item by value.
    return /^[cd*]$|^=|[ARLUD]:/.test(name) ? "=" + encodeURIComponent(name) : name;
  },

  engineLabel: function (popup, value) {
    const label = popup.getAttribute(value == "c" ? "currentenginelabel" : "defaultenginelabel");
    try {
      const browser = window.opener?.gBrowser ? window.opener : Services.wm.getMostRecentBrowserWindow();
      const engine = browser.easyDragToGo.getSearchEngine(value);
      if (engine) return label + "[" + engine.name + "]";
    } catch (e) { }
    return label;
  },

  createEnginesList: async function (popup) {
    let engines = [];
    try {
      engines = await lazy.SearchService.getVisibleEngines();
    } catch (e) { }
    const menu = popup.parentNode;
    const { value, label } = menu;
    const items = popup.childNodes;
    items[0].label = this.engineLabel(popup, "d");
    items[1].label = this.engineLabel(popup, "c");
    if (items.length != engines.length + 3 || engines.some(({ name }, i) => items[i + 3].label != name || items[i + 3].value != this.engineValue(name))) {
      while (items.length > 3) items[3].remove();
      for (const { name } of engines) {
        const item = popup.appendChild(document.createXULElement("menuitem"));
        item.label = name;
        item.value = this.engineValue(name);
      }
    }
    if (value && value != "c" && value != "d") {
      menu.value = value;
      if (!menu.selectedItem) menu.setAttribute("label", label);
    }
  },

  updateImgFloderStatus: function () {
    var items = ["img-edg-any", "img-edg-up", "img-edg-down", "img-edg-right", "img-edg-left"];
    var enabled = false;
    for (var it of items) {
      try {
        enabled = enabled || !document.getElementById(it)._disabled &&
          document.getElementById(it)._selectedItem == "save-df-img";
      } catch (e) { }
    }
    document.getElementById("imgSaveFloder-text").disabled =
      document.getElementById("imgSaveFloder-browserButton").disabled =
      document.getElementById("saveDomainName").disabled = !enabled;
    document.getElementById("EasydragtogoTimeout-text").disabled = 0;
  }
};

window.addEventListener("load", () => easyDragSettings.onLoad(true), { once: true });
