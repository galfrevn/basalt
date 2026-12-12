(action) => {
  const attempts = 50;
  const interval = 100;
  const dialogAttempts = 20;
  const controls = {
    like: ["like"],
    unlike: ["unlike"],
    repost: ["retweet", "retweetConfirm"],
    undoRepost: ["unretweet", "unretweetConfirm"],
    bookmark: ["bookmark"],
    removeBookmark: ["removeBookmark"],
  };
  const opposites = {
    like: "unlike",
    unlike: "like",
    repost: "unretweet",
    undoRepost: "retweet",
    bookmark: "removeBookmark",
    removeBookmark: "bookmark",
  };
  const path = `/i/web/status/${action.identifier}`;
  const report = (step) => {
    const internals = window.__TAURI_INTERNALS__;
    if (!internals) return;
    const address = new URL(`/i/basalt/act/${step}`, location.href).href;
    Promise.resolve(internals.invoke("capture", { address, body: "" })).catch(() => {});
  };
  const visit = () => {
    if (location.pathname === path) return;
    history.pushState({}, "", path);
    dispatchEvent(new PopStateEvent("popstate", { state: {} }));
  };
  const wait = (find, limit = attempts) =>
    new Promise((resolve) => {
      let remaining = limit;
      const look = () => {
        const found = find();
        if (found) {
          resolve(found);
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          resolve(null);
          return;
        }
        setTimeout(look, interval);
      };
      look();
    });
  const isOwnLink = (link) => {
    const parts = (link.getAttribute("href") ?? "").split("?")[0].split("/");
    const index = parts.indexOf("status");
    return index >= 0 && parts[index + 1] === action.identifier;
  };
  const article = () =>
    [...document.querySelectorAll("article")].find((candidate) =>
      [...candidate.querySelectorAll("a[href*='/status/']")].some(
        (link) => isOwnLink(link) && link.closest("article") === candidate,
      ),
    );
  const control = (scope, name) =>
    scope.querySelector(`[data-testid="${name}"]`) ?? labeled(scope, name);
  const isEnabled = (button) =>
    button.getAttribute("aria-disabled") !== "true" && !button.hasAttribute("disabled");
  const labels = {
    like: /^(like|me gusta)$/,
    unlike: /^(liked|unlike|ya no me gusta|te gusta)$/,
    retweet: /^(repost|retweet|repostear|retuitear)$/,
    unretweet: /^(reposted|undo repost|retweeted|reposteado|retuiteado|deshacer repost)$/,
    bookmark: /^(bookmark|guardar|añadir a elementos guardados)$/,
    removeBookmark: /^(bookmarked|remove bookmark|guardado|eliminar de elementos guardados)$/,
    reply: /^(reply|responder)$/,
  };
  const actionOf = (element) => {
    const parts = (element.getAttribute("aria-label") ?? "")
      .toLowerCase()
      .split(". ")
      .map((part) => part.replace(/^\d[\d.,]*\s*(?:(?:k|m|mil)\s+)?/, "").trim())
      .filter((part) => part.length > 0);
    return parts.at(-1) ?? "";
  };
  const buttonsOf = (scope) => [...scope.querySelectorAll("button, [role='button']")];
  const labeled = (scope, name) => {
    const pattern = labels[name];
    if (!pattern) return null;
    return (
      buttonsOf(scope).find(
        (button) =>
          pattern.test(actionOf(button)) && button.getAttribute("aria-pressed") !== "true",
      ) ?? null
    );
  };
  const reportControls = (scope) => {
    const buttons = buttonsOf(scope);
    report(`controls-buttons-${buttons.length}`);
    buttons.forEach((button, index) => {
      const spoken = actionOf(button);
      const known =
        Object.keys(labels).find((name) => labels[name].test(spoken)) ??
        (spoken.length === 0 ? "unlabeled" : "other");
      const pressed = button.getAttribute("aria-pressed") === "true" ? "-pressed" : "";
      report(`button-${index}-${known}${pressed}`);
    });
  };
  const press = async (scope, name) => {
    const button = await wait(() => control(scope, name));
    if (!button) {
      report(`control-missing-${name}`);
      reportControls(scope);
      return false;
    }
    button.click();
    report(`pressed-${name}`);
    return true;
  };
  const dialogEditor = () =>
    document.querySelector('[role="dialog"] [data-testid="tweetTextarea_0"]');
  const sendButton = (scope) =>
    [control(scope, "tweetButton"), control(scope, "tweetButtonInline")].find(
      (button) => button && isEnabled(button),
    );
  const reply = async (post) => {
    if (!(await press(post, "reply"))) return;
    const editor =
      (await wait(dialogEditor, dialogAttempts)) ??
      (await wait(() => control(document, "tweetTextarea_0")));
    if (!editor) {
      report("editor-missing");
      return;
    }
    const scope = editor.closest('[role="dialog"]') ?? document;
    editor.focus();
    document.execCommand("insertText", false, action.text);
    const send = await wait(() => sendButton(scope));
    if (!send) {
      report("send-missing");
      return;
    }
    send.click();
    report("sent");
  };
  const perform = async () => {
    visit();
    const post = await wait(article);
    if (!post) {
      const articles = document.querySelectorAll("article").length;
      const links = [...document.querySelectorAll("a[href*='/status/']")];
      const own = links.filter(isOwnLink).length;
      report(`post-missing-articles-${articles}-links-${links.length}-own-${own}`);
      return;
    }
    report("post-found");
    if (action.kind === "reply") {
      await reply(post);
      return;
    }
    const [first, confirm] = controls[action.kind] ?? [];
    const opposite = opposites[action.kind];
    if (opposite && control(post, opposite) && !control(post, first)) {
      report(`already-${action.kind}`);
      return;
    }
    if (!first || !(await press(post, first))) return;
    if (confirm) await press(document, confirm);
  };
  perform().catch(() => report("failed"));
};
