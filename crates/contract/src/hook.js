(() => {
  const TIMELINE_PATTERN = /\/i\/api\/graphql\/[^/]+\/(HomeTimeline|HomeLatestTimeline)/;

  const originalFetch = window.fetch;
  window.fetch = function (url, options) {
    const promise = originalFetch.call(this, url, options);
    captureIfTimeline(url, promise);
    return promise;
  };

  const OriginalXHR = XMLHttpRequest;
  const originalOpen = OriginalXHR.prototype.open;
  const originalSend = OriginalXHR.prototype.send;

  OriginalXHR.prototype.open = function (method, url) {
    this._basalt_url = url;
    return originalOpen.apply(this, arguments);
  };

  OriginalXHR.prototype.send = function () {
    const url = this._basalt_url;
    if (url && testUrl(url)) {
      this.addEventListener("load", () => {
        sendCapture(url, this.responseText);
      });
    }
    return originalSend.apply(this, arguments);
  };

  function captureIfTimeline(url, promise) {
    if (!testUrl(url)) return;
    promise.then(response => {
      const cloned = response.clone();
      cloned.text().then(body => sendCapture(url, body));
    });
  }

  function testUrl(url) {
    try {
      const u = typeof url === "string" ? new URL(url, location.origin) : url;
      return TIMELINE_PATTERN.test(u.pathname);
    } catch (_) {
      return false;
    }
  }

  function sendCapture(url, body) {
    try {
      window.__TAURI_INTERNALS__.invoke("capture", {
        address: typeof url === "string" ? url : url.href,
        body: body,
      });
    } catch (_) {}
  }
})();
