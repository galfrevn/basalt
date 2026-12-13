import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Landing, Snapshot } from "@basalt/sdk";
import { live } from "@/host/published";

export interface Source {
  snapshot(): Promise<Snapshot>;
  listen(listener: (snapshot: Snapshot) => void): Promise<() => void>;
  show(landing: Landing): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  quit(): Promise<void>;
  dismiss(): Promise<void>;
}

export const native: Source = {
  snapshot: live.snapshot,
  listen: live.listen,
  show: (landing) => invoke("show_window", { landing }),
  pause: () => invoke("pause_updates"),
  resume: () => invoke("resume_updates"),
  quit: () => invoke("close_app"),
  dismiss: () => getCurrentWindow().hide(),
};
