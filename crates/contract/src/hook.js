(operations) => {
  const operation = /^(?:\/i\/api)?\/graphql\/[^/]+\/([^/]+)$/;
  const addresses = new WeakMap();

  const resolve = (target) => {
    try {
      const text = target instanceof Request ? target.url : String(target);
      return new URL(text, location.href);
    } catch {
      return null;
    }
  };

  const badges = /^(?:\/i\/api)?\/2\/badge_count\/badge_count\.json$/;

  const unread = new Set();

  const isWatched = (address) => {
    if (badges.test(address?.pathname ?? "")) return true;
    const name = address?.pathname.match(operation)?.[1];
    if (name === undefined) return false;
    if (operations.includes(name)) return true;
    if (!unread.has(name)) {
      unread.add(name);
      deliver(new URL(`/i/basalt/unread/${encodeURIComponent(name)}`, location.href), "");
    }
    return false;
  };

  const parse = (text) => {
    if (typeof text !== "string") return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };

  const withVariables = (address, body) => {
    const variables = parse(body)?.variables;
    if (variables !== null && typeof variables === "object") {
      address.searchParams.set("variables", JSON.stringify(variables));
    }
    return address;
  };

  const requestBody = (target, options) => {
    if (options && options.body !== undefined) return Promise.resolve(options.body);
    if (!(target instanceof Request)) return Promise.resolve(null);
    try {
      return target
        .clone()
        .text()
        .catch(() => null);
    } catch {
      return Promise.resolve(null);
    }
  };

  const deliver = (address, body) => {
    const internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof body !== "string") return;
    Promise.resolve(internals.invoke("capture", { address: address.href, body })).catch(() => {});
  };

  const deliverViewer = () => {
    const screenName = window.__INITIAL_DATA__?.viewerScreenName;
    if (!window.__TAURI_INTERNALS__ || typeof screenName !== "string" || screenName.length === 0) {
      return false;
    }
    deliver(new URL("/i/basalt/viewer", location.href), screenName);
    return true;
  };

  const reportConnection = (state) =>
    deliver(new URL("/i/basalt/connection", location.href), state);

  const reportReachability = () => reportConnection(navigator.onLine ? "online" : "offline");
  window.addEventListener("online", reportReachability);
  window.addEventListener("offline", reportReachability);
  reportReachability();

  let viewerWaits = 0;
  const waitForViewer = () => {
    if (deliverViewer() || viewerWaits >= 60) return;
    viewerWaits += 1;
    setTimeout(waitForViewer, 500);
  };
  waitForViewer();

  const originalFetch = window.fetch;
  window.fetch = function (target, options) {
    const address = resolve(target);
    const sent = isWatched(address) ? requestBody(target, options) : null;
    const pending = originalFetch.call(this, target, options);
    if (sent !== null) {
      Promise.all([sent, pending.then((response) => response.clone().text())])
        .then(([request, body]) => deliver(withVariables(address, request), body))
        .catch(() => {});
      pending.catch(() => reportConnection("offline"));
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
    const resolved = addresses.get(this) ?? null;
    if (isWatched(resolved)) {
      const address = withVariables(resolved, rest[0]);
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
};
