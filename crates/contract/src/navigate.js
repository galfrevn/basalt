(navigation) => {
  const attempts = 50;
  const interval = 100;
  const visit = (path) => {
    if (location.pathname + location.search === path) return;
    history.pushState({}, "", path);
    dispatchEvent(new PopStateEvent("popstate", { state: {} }));
  };
  const homeTabs = () =>
    [...document.querySelectorAll("[role=tab]")].filter((tab) => !tab.hasAttribute("href"));
  const choose = (index, remaining) => {
    const tab = location.pathname === "/home" ? homeTabs()[index] : undefined;
    if (tab) {
      tab.click();
      return;
    }
    if (remaining > 0) setTimeout(() => choose(index, remaining - 1), interval);
  };
  if (navigation.kind === "path") {
    visit(navigation.path);
    return;
  }
  visit("/home");
  choose(navigation.index, attempts);
};
