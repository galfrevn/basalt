import { describe, expect, test } from "bun:test";

import { createNavigation } from "./navigation";

describe("navigation", () => {
  test("it starts at home with nothing stacked", () => {
    expect(createNavigation().route.value).toEqual({ destination: "home", stack: [] });
  });

  test("going to a destination clears the views stacked on the previous one", () => {
    const navigation = createNavigation();
    navigation.open({ kind: "profile", handle: "reader" });
    navigation.go("search");
    expect(navigation.route.value).toEqual({ destination: "search", stack: [] });
  });

  test("views stack on the destination and back returns one at a time", () => {
    const navigation = createNavigation();
    navigation.go("notifications");
    navigation.open({ kind: "post", post: "first" });
    navigation.open({ kind: "profile", handle: "reader" });
    navigation.back();
    expect(navigation.route.value).toEqual({
      destination: "notifications",
      stack: [{ kind: "post", post: "first" }],
    });
    navigation.back();
    navigation.back();
    expect(navigation.route.value).toEqual({ destination: "notifications", stack: [] });
  });

  test("going to the destination already shown notifies nobody", () => {
    const navigation = createNavigation();
    let notified = 0;
    navigation.route.subscribe(() => (notified += 1));
    navigation.go("home");
    navigation.back();
    expect(notified).toBe(0);
  });
});
