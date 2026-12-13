import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { fontRows, FontSetting, type FontRow } from "./fonts";

const group = {
  curated: [
    { identifier: "system", title: "System" },
    { identifier: "Georgia", title: "Georgia" },
  ],
  installed: ["Fira Sans", "Gill Sans", "Zapfino"],
};

function titles(rows: readonly FontRow[]): string[] {
  return rows.map((row) => (row.kind === "heading" ? `# ${row.title}` : row.choice.title));
}

test("suggested fonts are listed before the installed families", () => {
  expect(titles(fontRows(group, ""))).toEqual([
    "# Suggested",
    "System",
    "Georgia",
    "# Installed fonts",
    "Fira Sans",
    "Gill Sans",
    "Zapfino",
  ]);
});

test("a search keeps the matching fonts of both sections without case", () => {
  expect(titles(fontRows(group, " g"))).toEqual([
    "# Suggested",
    "Georgia",
    "# Installed fonts",
    "Gill Sans",
  ]);
  expect(titles(fontRows(group, "zap"))).toEqual(["# Installed fonts", "Zapfino"]);
  expect(fontRows(group, "nothing like it")).toEqual([]);
});

test("the font button names the setting and the chosen font in that font", () => {
  const html = renderToStaticMarkup(
    <FontSetting
      label="Text font"
      purpose="body"
      value="Georgia"
      group={group}
      isOpen={false}
      onToggle={() => {}}
      onChange={() => {}}
    />,
  );
  expect(html).toContain('aria-expanded="false"');
  expect(html).toContain('aria-label="Text font, Georgia"');
  expect(html).toContain("font-family:&quot;Georgia&quot;, var(--font-choice-jakarta)");
});

test("an open picker lists the choices with the selected one marked", () => {
  const html = renderToStaticMarkup(
    <FontSetting
      label="Code font"
      purpose="code"
      value="Fira Sans"
      group={group}
      isOpen
      onToggle={() => {}}
      onChange={() => {}}
    />,
  );
  expect(html).toContain('role="listbox" aria-label="Code font"');
  expect(html).toMatch(/role="option" aria-selected="true" tabindex="0"[^>]*>.*?Fira Sans/);
  expect(html.match(/role="option"/g)).toHaveLength(5);
});
