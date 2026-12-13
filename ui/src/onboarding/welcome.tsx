import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/arc/button/button";
import { useHost } from "@/host/context";
import { chordOf } from "@/host/keys";
import { classes } from "@/styles/classes";
import { FiltersStep } from "./filters";
import { KeysStep } from "./keys";
import { ThemeStep } from "./theme";

interface Step {
  readonly title: string;
  readonly invitation: string;
  readonly forward: string;
  readonly Body: () => ReactNode;
}

const steps: readonly Step[] = [
  {
    title: "Make it yours",
    invitation: "Pick how Basalt looks. You can change it any time with T or in Settings.",
    forward: "Continue",
    Body: ThemeStep,
  },
  {
    title: "What should never reach you?",
    invitation:
      "Basalt hides these before they are drawn. Every hidden post keeps its reason, and F shows them all.",
    forward: "Continue",
    Body: FiltersStep,
  },
  {
    title: "Read without the mouse",
    invitation: "Basalt is built for the keyboard. Try it now: press J.",
    forward: "Start reading",
    Body: KeysStep,
  },
];

const passedThrough = "theme.toggle";

const control =
  "h-action! min-h-action! rounded-pill! border-0! px-control-inset! leading-metric! font-semibold!";

function answersItself(target: EventTarget | null): boolean {
  return (
    typeof HTMLElement !== "undefined" &&
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest("input, textarea, [contenteditable='true'], button, a") !== null)
  );
}

function Dots({ position }: { position: number }) {
  return (
    <div
      className="flex gap-snug"
      role="group"
      aria-label={`Step ${position + 1} of ${steps.length}`}
    >
      {steps.map((step, place) => (
        <span
          key={step.title}
          className={classes(
            "h-snug rounded-pill",
            place === position ? "w-step bg-accent" : "w-snug bg-border",
          )}
        />
      ))}
    </div>
  );
}

export function Welcome() {
  const host = useHost();
  const [step, setStep] = useState(steps[0]);
  useEffect(() => {
    const guard = (event: KeyboardEvent) => {
      if (event.defaultPrevented || answersItself(event.target)) return;
      const chord = chordOf(event);
      if (chord === undefined) return;
      const command = host.commands.bound(chord);
      if (command?.identifier === passedThrough) return;
      if (command === undefined && !host.commands.hasPrefix(chord)) return;
      event.preventDefault();
    };
    window.addEventListener("keydown", guard, true);
    return () => window.removeEventListener("keydown", guard, true);
  }, [host]);
  if (step === undefined) return null;
  const position = steps.indexOf(step);
  const previous = steps[position - 1];
  const next = steps[position + 1];
  const finish = () =>
    void host.transport
      .finishOnboarding()
      .catch(() => host.failure.set("The first run could not be finished."));
  return (
    <section
      className="mx-inset-gap mb-inset-gap flex min-h-0 flex-1 flex-col gap-space-8 overflow-hidden rounded-panel bg-surface px-space-12 pt-space-12 pb-welcome-bottom shadow-ring"
      aria-label="First run"
    >
      <header className="flex flex-col gap-cozy">
        <Dots position={position} />
        <h1 className="m-0 mt-space-2 text-welcome leading-metric font-semibold tracking-display text-foreground">
          {step.title}
        </h1>
        <p className="m-0 max-w-welcome-text text-prose text-secondary">{step.invitation}</p>
      </header>
      <step.Body />
      <div className="flex-1" />
      <footer className="flex items-center justify-between">
        <Button
          className={control}
          variant="ghost"
          size="sm"
          disabled={previous === undefined}
          onClick={() => setStep(previous)}
        >
          Back
        </Button>
        <span className="flex gap-space-2">
          <Button className={control} variant="ghost" size="sm" onClick={finish}>
            Skip
          </Button>
          <Button
            className={control}
            size="sm"
            onClick={() => (next === undefined ? finish() : setStep(next))}
          >
            {step.forward}
          </Button>
        </span>
      </footer>
    </section>
  );
}
