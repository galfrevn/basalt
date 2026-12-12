import type { AssistantSettings, Provider } from "@basalt/sdk";
import { useEffect, useState } from "react";
import { Button } from "@/components/arc/button/button";
import { Input } from "@/components/arc/input/input";
import SegmentedControl from "@/components/arc/segmented-control/segmented-control";
import { useHost, useSnapshotValue } from "@/host/context";

const providers: readonly { value: Provider; label: string }[] = [
  { value: "local", label: "On this Mac" },
  { value: "remote", label: "Remote" },
];

function isProvider(value: string): value is Provider {
  return providers.some((provider) => provider.value === value);
}

function Field({
  label,
  value,
  description,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string;
  description: string;
  placeholder?: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(value);
  if (saved !== value) {
    setSaved(value);
    setDraft(value);
  }
  return (
    <Input
      label={label}
      value={draft}
      description={description}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      {...(placeholder === undefined ? {} : { placeholder })}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== value) onCommit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

function Key() {
  const host = useHost();
  const [isSaved, setSaved] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [isBusy, setBusy] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    host.transport.assistantKey().then(
      (saved) => {
        if (isCurrent) setSaved(saved);
      },
      () => host.failure.set("The Keychain could not be read."),
    );
    return () => {
      isCurrent = false;
    };
  }, [host]);
  const change = async (action: () => Promise<void>, saved: boolean, message: string) => {
    setBusy(true);
    try {
      await action();
      setSaved(saved);
      setDraft("");
    } catch {
      host.failure.set(message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-space-2">
      <Input
        label={isSaved ? "Replace key" : "Key"}
        type="password"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        description={
          isSaved
            ? "A key is saved in the Keychain."
            : "No key saved. It is kept only in the Keychain."
        }
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="flex gap-space-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={isBusy || draft.trim() === ""}
          onClick={() =>
            void change(
              () => host.transport.saveAssistantKey(draft),
              true,
              "The key could not be saved in the Keychain.",
            )
          }
        >
          {isSaved ? "Replace" : "Save key"}
        </Button>
        {isSaved && (
          <Button
            size="sm"
            variant="ghost"
            disabled={isBusy}
            onClick={() =>
              void change(
                () => host.transport.deleteAssistantKey(),
                false,
                "The key could not be deleted from the Keychain.",
              )
            }
          >
            Delete key
          </Button>
        )}
      </div>
    </div>
  );
}

export function AssistantChoices() {
  const host = useHost();
  const settings = useSnapshotValue((snapshot) => snapshot.preferences.assistant);
  const save = (change: Partial<AssistantSettings>) =>
    void host.transport
      .setAssistant({ ...settings, ...change })
      .catch(() => host.failure.set("The assistant settings could not be saved."));
  const isLocal = settings.provider === "local";
  return (
    <div className="flex flex-col gap-space-3 pb-space-3">
      <SegmentedControl
        label="Provider"
        value={settings.provider}
        options={[...providers]}
        onValueChange={(provider) => {
          if (isProvider(provider)) save({ provider });
        }}
        fullWidth
      />
      {isLocal ? (
        <>
          <Field
            label="Address"
            value={settings.localAddress}
            description="A model server running on this Mac. Nothing leaves it."
            onCommit={(localAddress) => save({ localAddress })}
          />
          <Field
            label="Model"
            value={settings.localModel}
            placeholder="Model name"
            description="The name the server gives the model."
            onCommit={(localModel) => save({ localModel })}
          />
        </>
      ) : (
        <>
          <Field
            label="Address"
            value={settings.remoteAddress}
            description="The posts you ask about are sent here, after you agree once."
            onCommit={(remoteAddress) => save({ remoteAddress })}
          />
          <Field
            label="Model"
            value={settings.remoteModel}
            placeholder="Model name"
            description="The model name the provider lists."
            onCommit={(remoteModel) => save({ remoteModel })}
          />
          <Key />
        </>
      )}
      <Field
        label="Language"
        value={settings.language}
        description="Answers and translations are written in this language."
        onCommit={(language) => save({ language })}
      />
    </div>
  );
}
