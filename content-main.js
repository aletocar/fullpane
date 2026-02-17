(function () {
  "use strict";

  // --- State ---
  let enabled = true;
  let fullpaneElement = null;
  let savedStyle = null;
  let ancestorOverrides = []; // { el, prevStyle }
  let escListener = null;
  let observer = null;

  // --- Save native references ---
  const nativeRequestFullscreen =
    Element.prototype.requestFullscreen ||
    Element.prototype.webkitRequestFullscreen;

  const nativeExitFullscreen =
    Document.prototype.exitFullscreen ||
    Document.prototype.webkitExitFullscreen;

  const nativeFullscreenElementGetter =
    Object.getOwnPropertyDescriptor(Document.prototype, "fullscreenElement") ||
    Object.getOwnPropertyDescriptor(
      Document.prototype,
      "webkitFullscreenElement"
    );

  const nativeFullscreenGetter = Object.getOwnPropertyDescriptor(
    Document.prototype,
    "fullscreen"
  );

  // --- Fullpane enter/exit ---

  function dispatchFullscreenEvents(element) {
    const evt = new Event("fullscreenchange", { bubbles: true });
    document.dispatchEvent(evt);
    if (element) element.dispatchEvent(new Event("fullscreenchange", { bubbles: true }));

    const wkEvt = new Event("webkitfullscreenchange", { bubbles: true });
    document.dispatchEvent(wkEvt);
    if (element) element.dispatchEvent(new Event("webkitfullscreenchange", { bubbles: true }));

    window.dispatchEvent(new Event("resize"));
  }

  function enterFullpane(element) {
    // If already in fullpane, exit first
    if (fullpaneElement) {
      exitFullpane();
    }

    // Save current inline style
    savedStyle = element.getAttribute("style") || "";
    element.setAttribute("data-fullpane-prev-style", savedStyle);

    // Walk up ancestors and neutralize stacking contexts so position:fixed
    // and z-index work relative to the viewport, not a parent context.
    ancestorOverrides = [];
    var ancestor = element.parentElement;
    while (ancestor && ancestor !== document.documentElement) {
      ancestorOverrides.push({
        el: ancestor,
        prevStyle: ancestor.getAttribute("style") || "",
      });
      ancestor.style.setProperty("position", "static", "important");
      ancestor.style.setProperty("transform", "none", "important");
      ancestor.style.setProperty("filter", "none", "important");
      ancestor.style.setProperty("opacity", "1", "important");
      ancestor.style.setProperty("clip", "auto", "important");
      ancestor.style.setProperty("clip-path", "none", "important");
      ancestor.style.setProperty("contain", "none", "important");
      ancestor.style.setProperty("will-change", "auto", "important");
      ancestor.style.setProperty("overflow", "visible", "important");
      ancestor.style.setProperty("z-index", "auto", "important");
      ancestor = ancestor.parentElement;
    }

    // Style the element — box-shadow provides the black backdrop
    element.style.cssText =
      "position:fixed !important; top:0 !important; left:0 !important; " +
      "width:100vw !important; height:100vh !important; " +
      "z-index:2147483647 !important; object-fit:contain !important; " +
      "background:#000 !important; margin:0 !important; padding:0 !important; " +
      "border:none !important; transform:none !important; " +
      "box-shadow:0 0 0 9999px #000 !important;";

    fullpaneElement = element;

    // ESC key listener (capture phase)
    escListener = function (e) {
      if (e.key === "Escape" || e.keyCode === 27) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        exitFullpane();
      }
    };
    window.addEventListener("keydown", escListener, true);

    // MutationObserver to detect element removal
    observer = new MutationObserver(function () {
      if (fullpaneElement && !document.contains(fullpaneElement)) {
        exitFullpane();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    dispatchFullscreenEvents(element);
  }

  function exitFullpane() {
    if (!fullpaneElement) return;

    var element = fullpaneElement;

    // Restore element's saved inline style
    var prev = element.getAttribute("data-fullpane-prev-style");
    if (prev != null) {
      if (prev === "") {
        element.removeAttribute("style");
      } else {
        element.setAttribute("style", prev);
      }
      element.removeAttribute("data-fullpane-prev-style");
    }

    // Restore ancestor styles
    for (var i = 0; i < ancestorOverrides.length; i++) {
      var entry = ancestorOverrides[i];
      if (entry.prevStyle === "") {
        entry.el.removeAttribute("style");
      } else {
        entry.el.setAttribute("style", entry.prevStyle);
      }
    }
    ancestorOverrides = [];

    // Remove ESC listener
    if (escListener) {
      window.removeEventListener("keydown", escListener, true);
      escListener = null;
    }

    // Disconnect observer
    if (observer) {
      observer.disconnect();
      observer = null;
    }

    fullpaneElement = null;
    savedStyle = null;

    dispatchFullscreenEvents(element);
  }

  // --- Override Fullscreen API ---

  Element.prototype.requestFullscreen = function (options) {
    if (enabled) {
      enterFullpane(this);
      return Promise.resolve();
    }
    return nativeRequestFullscreen.call(this, options);
  };

  // Webkit variant
  Element.prototype.webkitRequestFullscreen = function (options) {
    if (enabled) {
      enterFullpane(this);
      return Promise.resolve();
    }
    return nativeRequestFullscreen.call(this, options);
  };

  Document.prototype.exitFullscreen = function () {
    if (fullpaneElement) {
      exitFullpane();
      return Promise.resolve();
    }
    return nativeExitFullscreen.call(this);
  };

  Document.prototype.webkitExitFullscreen = function () {
    if (fullpaneElement) {
      exitFullpane();
      return;
    }
    if (nativeExitFullscreen) {
      return nativeExitFullscreen.call(this);
    }
  };

  // --- Spoof fullscreen element / state getters ---

  Object.defineProperty(Document.prototype, "fullscreenElement", {
    get: function () {
      if (fullpaneElement) return fullpaneElement;
      return nativeFullscreenElementGetter
        ? nativeFullscreenElementGetter.get.call(this)
        : null;
    },
    configurable: true,
  });

  Object.defineProperty(Document.prototype, "webkitFullscreenElement", {
    get: function () {
      if (fullpaneElement) return fullpaneElement;
      return nativeFullscreenElementGetter
        ? nativeFullscreenElementGetter.get.call(this)
        : null;
    },
    configurable: true,
  });

  Object.defineProperty(Document.prototype, "fullscreen", {
    get: function () {
      if (fullpaneElement) return true;
      return nativeFullscreenGetter
        ? nativeFullscreenGetter.get.call(this)
        : false;
    },
    configurable: true,
  });

  Object.defineProperty(Document.prototype, "webkitIsFullScreen", {
    get: function () {
      if (fullpaneElement) return true;
      return nativeFullscreenGetter
        ? nativeFullscreenGetter.get.call(this)
        : false;
    },
    configurable: true,
  });

  // --- Listen for state from isolated world ---

  window.addEventListener("__fullpane_state", function (e) {
    if (e.detail && typeof e.detail.enabled === "boolean") {
      enabled = e.detail.enabled;
      // If disabled while in fullpane, exit
      if (!enabled && fullpaneElement) {
        exitFullpane();
      }
    }
  });

  // Query state on load
  window.dispatchEvent(new CustomEvent("__fullpane_query_state"));
})();
