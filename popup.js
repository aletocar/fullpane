document.addEventListener("DOMContentLoaded", function () {
  var toggle = document.getElementById("toggle");
  var label = document.getElementById("status-label");

  function updateLabel(on) {
    label.textContent = on ? "Enabled" : "Disabled";
  }

  // Load current state
  chrome.storage.local.get({ fullpaneEnabled: true }, function (result) {
    toggle.checked = result.fullpaneEnabled;
    updateLabel(result.fullpaneEnabled);
  });

  // Save on change
  toggle.addEventListener("change", function () {
    var on = toggle.checked;
    chrome.storage.local.set({ fullpaneEnabled: on });
    updateLabel(on);
  });
});
