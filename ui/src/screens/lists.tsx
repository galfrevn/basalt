import type { Surface } from "@basalt/sdk";
import { List } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";

export function ListsScreen({ surface }: { surface: Extract<Surface, { kind: "lists" }> }) {
  return (
    <Timeline
      surface={surface}
      title="Lists"
      empty={
        <Empty
          icon={List}
          heading="No lists to show"
          description="Lists you made or follow will show up here."
        />
      }
    />
  );
}
