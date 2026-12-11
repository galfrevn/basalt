export type Appearance = "light" | "dark";

export type Token =
  | "background"
  | "surface"
  | "foreground"
  | "text-secondary"
  | "border"
  | "accent"
  | "success"
  | "warning"
  | "danger";

export interface Theme {
  readonly identifier: string;
  readonly title: string;
  readonly appearance: Appearance;
  readonly tokens?: Readonly<Partial<Record<Token, string>>>;
}
