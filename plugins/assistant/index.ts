import {
  definePlugin,
  selectedPost,
  type AssistantTask,
  type Context,
  type Disposable,
} from "@basalt/sdk";

type PostTask = Extract<AssistantTask, { post: unknown }>["kind"];

function aboutSelected(context: Context, kind: PostTask) {
  const post = selectedPost(context);
  if (post) context.assistant.run({ kind, post: post.identifier });
}

function isWrittenHere(context: Context): boolean {
  const { provider, localModel } = context.snapshot.preferences.assistant;
  return provider === "local" && localModel.trim() !== "";
}

function offerSummaries(context: Context) {
  let offer: Disposable | null = null;
  const follow = () => {
    if (isWrittenHere(context) && offer === null)
      offer = context.digest.summarize((_digest, signal) =>
        context.assistant.write({ kind: "missed", tab: "forYou" }, signal),
      );
    if (!isWrittenHere(context) && offer !== null) {
      offer.dispose();
      offer = null;
    }
  };
  follow();
  context.subscribe(follow);
}

export const assistant = definePlugin({
  identifier: "assistant",
  title: "Assistant",
  description: "Explain, summarize and translate posts with a model you choose.",
  setup(context) {
    offerSummaries(context);
    context.commands.register({
      identifier: "assistant.explain",
      title: "Explain this post",
      keys: ["a e"],
      run: () => aboutSelected(context, "explain"),
    });
    context.commands.register({
      identifier: "assistant.summarize",
      title: "Summarize this conversation",
      keys: ["a s"],
      run: () => {
        const { surface } = context.snapshot;
        if (surface.kind === "post")
          context.assistant.run({ kind: "summarize", post: surface.identifier });
        else aboutSelected(context, "summarize");
      },
    });
    context.commands.register({
      identifier: "assistant.translate",
      title: "Translate this post",
      keys: ["a t"],
      run: () => aboutSelected(context, "translate"),
    });
    context.commands.register({
      identifier: "assistant.missed",
      title: "Summarize what I missed",
      keys: ["a m"],
      run: () => {
        const { surface } = context.snapshot;
        context.assistant.run({
          kind: "missed",
          tab: surface.kind === "home" ? surface.tab : "forYou",
        });
      },
    });
  },
});
