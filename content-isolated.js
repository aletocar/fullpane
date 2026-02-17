(function () {
  "use strict";

  let currentEnabled = true;

  function sendState() {
    window.dispatchEvent(
      new CustomEvent("__fullpane_state", { detail: { enabled: currentEnabled } })
    );
  }

  // Read initial state (setTimeout to let MAIN world script register listeners)
  setTimeout(function () {
    chrome.storage.local.get({ fullpaneEnabled: true }, function (result) {
      currentEnabled = result.fullpaneEnabled;
      sendState();
    });
  }, 0);

  // Respond to queries from MAIN world
  window.addEventListener("__fullpane_query_state", function () {
    sendState();
  });

  // Relay live changes from popup toggle
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === "local" && changes.fullpaneEnabled) {
      currentEnabled = changes.fullpaneEnabled.newValue;
      sendState();
    }
  });
})();
