import { Alert } from "@/components/arc/alert/alert";
import { useFailure, useHost, useSnapshot } from "@/host/context";
import { Timeline } from "@/timeline/timeline";
import { Filtered } from "./filtered";
import { Shortcuts } from "./shortcuts";
import { Signin } from "./signin";
import { Starting } from "./starting";
import { Titlebar } from "./titlebar";

export function Shell() {
  const host = useHost();
  const { session } = useSnapshot();
  const failure = useFailure();
  return (
    <div className="relative flex h-full min-h-0 flex-col" data-tauri-drag-region>
      <Titlebar />
      {failure && (
        <div className="absolute bottom-space-4 left-1/2 z-10 w-full max-w-column -translate-x-1/2 px-space-4">
          <Alert
            className="shadow-floating!"
            tone="danger"
            title={failure}
            onDismiss={() => host.failure.set(null)}
          >
            Please try again.
          </Alert>
        </div>
      )}
      {session === "starting" ? (
        <Starting />
      ) : session === "signedOut" ? (
        <Signin />
      ) : session === "signedIn" ? (
        <Timeline />
      ) : (
        <main className="flex-1" />
      )}
      <Filtered />
      <Shortcuts />
    </div>
  );
}
