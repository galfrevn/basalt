import type { Account } from "./model";

export function accountTitle(account: Account): string {
  return account.name ?? account.handle ?? "New account";
}
