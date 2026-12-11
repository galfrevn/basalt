import type { Disposable } from "@basalt/sdk";

export interface Registry<Item extends { readonly identifier: string }> {
  register(item: Item): Disposable;
  find(identifier: string): Item | undefined;
  list(): readonly Item[];
}

export function createRegistry<Item extends { readonly identifier: string }>(): Registry<Item> {
  const items = new Map<string, Item>();
  return {
    register(item) {
      items.set(item.identifier, item);
      return {
        dispose: () => {
          if (items.get(item.identifier) === item) items.delete(item.identifier);
        },
      };
    },
    find: (identifier) => items.get(identifier),
    list: () => [...items.values()],
  };
}
