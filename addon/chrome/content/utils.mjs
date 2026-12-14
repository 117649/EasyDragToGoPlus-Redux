// Code by Sunwan
//

const searchModes = "(fg|bg|cur|site|find|savetext|copyToClipboard|list)$";
const searchEnd = new RegExp("-" + searchModes);

export const easyDragUtils = {

    pref:           Components.classes['@mozilla.org/preferences-service;1'].
                      getService(Components.interfaces.nsIPrefService).getBranch("extensions.easydragtogo."),
    WinDlFolder:    '\\My Documents\\My Pictures',
    MacDlFolder:    '/Pictures',
    UnixDlFolder:   '/Desktop',

    _dlFolder: null,
    get dlFolder() {
      if (!this._dlFolder) {
        var fileLocator = Components.classes["@mozilla.org/file/directory_service;1"].
                            getService(Components.interfaces.nsIProperties);
        var dir = fileLocator.get("Home", Components.interfaces.nsIFile);
        var platform = Services.appinfo.OS;
        if (platform.indexOf("WINNT") == 0)
          this._dlFolder = dir.path + this.WinDlFolder;
        else if (platform.indexOf("Darwin") == 0)
          this._dlFolder = dir.path + this.MacDlFolder;
        else
          this._dlFolder = dir.path + this.UnixDlFolder;
      }
      return this._dlFolder;
    },

    getDownloadFolder: function(index = 1) {
      return this.getPref("img.folder" + (index >= 2 && index <= 4 ? index : ""), this.dlFolder);
    },

    gestureModes: ["RLUD", "UD", "RL", "A", "N"],
    gestureDirections: ["A", "R", "L", "U", "D"],
    searchAction: new RegExp("^search([-=])(?:(.+)-|(?<=-))" + searchModes),

    getGesture: function(target) {
      var value = this.getPref(target + ".actionSets", "|");
      var actions = {};
      let previous;
      for (const [field, direction, action] of value.matchAll(/(?:^|\||\s+)([ARLUD]):(.*?)(?=\s+[ARLUD]:|$)/g)) {
        // Older settings stored engine names such as "ACME R: west" without escaping the direction marker.
        if (/^search-/.test(actions[previous]) && !/^(search[-=]|custom#|do-nothing$|(?:img|save|link)-)/.test(action) &&
            (!searchEnd.test(actions[previous]) || searchEnd.test(action))) {
          actions[previous] += field;
        } else {
          actions[direction] = action;
          previous = direction;
        }
      }
      return { mode: value.split("|")[0], actions };
    },

    setGesture: function(target, gesture) {
      this.setPref(target + ".actionSets", gesture.mode + "|" + this.gestureDirections.map(direction =>
        gesture.actions[direction] ? " " + direction + ":" + gesture.actions[direction] : ""
      ).join(""));
    },

    getGestureAction: function(target, X, Y) {
      var gesture = this.getGesture(target);
      var direction;
      switch (gesture.mode) {
        case "A": direction = "A"; break;
        case "UD": direction = Y > 0 ? "D" : "U"; break;
        case "RL": direction = X > 0 ? "R" : "L"; break;
        case "RLUD":
          direction = X > Y ? (X + Y > 0 ? "R" : "U") : (X + Y > 0 ? "D" : "L");
          break;
        default: return "";
      }
      return gesture.actions[direction] || "";
    },

    getPref: function(prefname, value) {
      try {
        var scelta;
        if (typeof(value) == "boolean")
          scelta = this.pref.getBoolPref(prefname);
        else if (typeof(value) == "number")
          scelta = this.pref.getIntPref(prefname);
        else if (typeof(value) == "string")
          scelta = this.pref.getStringPref(prefname);
        return scelta;
      } catch (e) {
        this.setPref(prefname, value);
        return value;
      }
    },

    setPref: function(prefname, value) {
      if (typeof(value) == "boolean")
        this.pref.setBoolPref(prefname, value);
      else if (typeof(value) == "number")
        this.pref.setIntPref(prefname, value);
      else if (typeof(value) == "string") {
        this.pref.setStringPref(prefname, value);
      }
    }
};
