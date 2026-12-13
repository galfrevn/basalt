import { accountTitle, definePlugin, type Context, type Disposable } from "@basalt/sdk";

const mostAccounts = 9;

function roster(context: Context): string {
  return context.snapshot.accounts
    .slice(0, mostAccounts)
    .map((summary) => accountTitle(summary.account))
    .join("\n");
}

function bind(context: Context, position: number): Disposable {
  const summary = context.snapshot.accounts[position];
  return context.commands.register({
    identifier: `account.${position + 1}`,
    title: `Switch to ${summary ? accountTitle(summary.account) : `account ${position + 1}`}`,
    group: "Accounts",
    keys: [`ctrl+shift+${position + 1}`],
    run: () => {
      const chosen = context.snapshot.accounts[position];
      if (!chosen || chosen.isActive) return;
      return context.accounts.switchTo(chosen.account.identifier);
    },
  });
}

export const accounts = definePlugin({
  identifier: "accounts",
  title: "Accounts",
  description: "Read as any of the accounts signed in on this Mac.",
  isRequired: true,
  setup(context) {
    let listed = "";
    const bound: Disposable[] = [];
    const follow = () => {
      const current = roster(context);
      if (current === listed) return;
      listed = current;
      for (const binding of bound.splice(0)) binding.dispose();
      const count = Math.min(context.snapshot.accounts.length, mostAccounts);
      for (let position = 0; position < count; position++) bound.push(bind(context, position));
    };
    follow();
    context.subscribe(follow);
    context.commands.register({
      identifier: "account.add",
      title: "Add another account",
      group: "Accounts",
      run: () => context.accounts.add(),
    });
    context.commands.register({
      identifier: "account.signOut",
      title: "Sign out of this account",
      group: "Accounts",
      run: () => {
        const active = context.snapshot.accounts.find((summary) => summary.isActive);
        if (!active) return;
        return context.accounts.signOut(active.account.identifier);
      },
    });
  },
});
