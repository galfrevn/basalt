import type { Surface } from "@basalt/sdk";
import { MessageSquareText } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";

export function PostScreen({ surface }: { surface: Extract<Surface, { kind: "post" }> }) {
  return (
    <Timeline
      surface={surface}
      title="Post"
      empty={
        <Empty
          icon={MessageSquareText}
          heading="A post and its replies"
          description="The post and the conversation under it will show up here."
        />
      }
    />
  );
}
