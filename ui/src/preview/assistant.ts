import type { AssistantFailure, AssistantTask, Preferences } from "@basalt/sdk";
import type { Transport } from "../host/transport";

type AssistantTransport = Pick<
  Transport,
  | "setAssistant"
  | "consentAssistant"
  | "assistantKey"
  | "saveAssistantKey"
  | "deleteAssistantKey"
  | "runAssistant"
  | "cancelAssistant"
>;

const answers: Record<AssistantTask["kind"], string> = {
  explain:
    "The author is saying that a small release shipped every day is easier to review and undo than one large release at the end of the month.\n\nThe post it replies to asked how the team keeps quality up while moving fast, so this is the answer: keep each change small enough that a mistake is cheap.",
  summarize:
    "- The first post argues that small daily releases are safer than big monthly ones.\n- Most replies agree and share how their teams review smaller changes faster.\n- A few push back: some fixes only make sense when shipped together.\n- The author closes by suggesting feature flags as the middle ground.",
  translate:
    "Shipping a little every day beats shipping a lot once a month. Smaller changes are easier to review, and when something breaks, you know exactly where to look.",
  missed:
    "- Release practice: several people you follow traded notes on shipping small changes daily.\n- Design: a thread on calmer interfaces and why fewer colors read faster.\n- Reading: two long posts recommended books on attention and focus.\n- Events: a conference opened talk submissions until the end of the month.",
};

const pace = 40;
const wordsPerTick = 2;

function refuse(failure: AssistantFailure): never {
  throw failure;
}

export function createPreviewAssistant(
  read: () => Preferences,
  write: (preferences: Preferences) => void,
): AssistantTransport {
  let isKeySaved = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearInterval(timer);
    timer = undefined;
  };
  return {
    setAssistant: async (assistant) => write({ ...read(), assistant }),
    consentAssistant: async () => {
      const preferences = read();
      write({ ...preferences, assistantConsent: preferences.assistant.remoteAddress });
    },
    assistantKey: async () => isKeySaved,
    saveAssistantKey: async (key) => {
      if (key.trim() === "") refuse({ kind: "invalidKey" });
      isKeySaved = true;
    },
    deleteAssistantKey: async () => {
      isKeySaved = false;
    },
    runAssistant: async (task, listener) => {
      const { assistant, assistantConsent } = read();
      const isRemote = assistant.provider === "remote";
      const model = isRemote ? assistant.remoteModel : assistant.localModel;
      if (model.trim() === "") refuse({ kind: "missingModel" });
      if (isRemote && !isKeySaved) refuse({ kind: "missingKey" });
      if (isRemote && assistantConsent !== assistant.remoteAddress)
        refuse({ kind: "consentRequired", address: assistant.remoteAddress });
      stop();
      const words = answers[task.kind].split(/(?<= )/);
      let position = 0;
      timer = setInterval(() => {
        const text = words.slice(position, position + wordsPerTick).join("");
        position += wordsPerTick;
        if (text) listener({ kind: "text", text });
        if (position >= words.length) {
          stop();
          listener({ kind: "finished" });
        }
      }, pace);
    },
    cancelAssistant: async () => stop(),
  };
}
