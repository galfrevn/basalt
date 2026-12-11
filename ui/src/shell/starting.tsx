import { Spinner } from "@/components/spinner";

export function Starting() {
  return (
    <div className="grid flex-1 place-items-center" data-tauri-drag-region>
      <Spinner className="animate-appear" label="Opening your session" />
    </div>
  );
}
