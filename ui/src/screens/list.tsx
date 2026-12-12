import type { Surface } from "@basalt/sdk";
import { List } from "lucide-react";
import { Timeline } from "@/timeline/timeline";
import { Empty } from "./empty";

export function ListScreen({ surface }: { surface: Extract<Surface, { kind: "list" }> }) {
  return (
    <Timeline
      surface={surface}
      title="List"
      empty={
        <Empty
          icon={List}
          heading="No posts in this list"
          description="Posts from its members will show up here."
        />
      }
    />
  );
}
