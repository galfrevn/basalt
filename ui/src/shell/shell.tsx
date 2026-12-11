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
    <div className="app">
      <Titlebar />
      {failure && (
        <div className="failure">
          <Alert tone="danger" title={failure} onDismiss={() => host.failure.set(null)}>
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
        <main className="signin-page" />
      )}
      <Filtered />
      <Shortcuts />
    </div>
  );
}
