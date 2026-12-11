(() => {
  const timeline = /\/i\/api\/graphql\/[^/]+\/(HomeTimeline|HomeLatestTimeline)$/;
  const addresses = new WeakMap();

  const resolve = (target) => {
    try {
      const text = target instanceof Request ? target.url : String(target);
      return new URL(text, location.href);
    } catch {
      return null;
    }
  };

  const isTimeline = (address) => address !== null && timeline.test(address.pathname);

  const deliver = (address, body) => {
    const internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof body !== "string") return;
    Promise.resolve(internals.invoke("capture", { address: address.href, body })).catch(() => {});
  };

  const originalFetch = window.fetch;
  window.fetch = function (target, options) {
    const pending = originalFetch.call(this, target, options);
    const address = resolve(target);
    if (isTimeline(address)) {
      pending
        .then((response) => response.clone().text())
        .then((body) => deliver(address, body))
        .catch(() => {});
    }
    return pending;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, target, ...rest) {
    addresses.set(this, resolve(target));
    return originalOpen.call(this, method, target, ...rest);
  };

  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...rest) {
    const address = addresses.get(this) ?? null;
    if (isTimeline(address)) {
      const onSettled = () => {
        const isSuccessful = this.status >= 200 && this.status < 300;
        const isText = this.responseType === "" || this.responseType === "text";
        if (isSuccessful && isText) {
          deliver(address, this.responseText);
        }
      };
      this.addEventListener("loadend", onSettled, { once: true });
    }
    return originalSend.apply(this, rest);
  };
})();
