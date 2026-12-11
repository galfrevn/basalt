import { Button } from "@/components/arc/button/button";
import { useHost } from "@/host/context";

export function Signin() {
  const host = useHost();
  return (
    <main className="center">
      <div className="welcome">
        <svg className="mark" viewBox="0 0 72 72" fill="none" aria-hidden="true">
          <path
            d="M12 25 24 18 36 25 36 47 24 54 12 47Z M36 25 48 18 60 25 60 47 48 54 36 47 M24 18 36 11 48 18 M24 54 36 61 48 54 M24 18 24 54 M48 18 48 54"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        <h1>Your timeline, without the noise</h1>
        <p>A calmer place to catch up on what matters to you.</p>
        <Button
          onClick={() =>
            void host.transport
              .signIn()
              .catch(() => host.failure.set("Sign in could not be started."))
          }
        >
          Sign in
        </Button>
      </div>
    </main>
  );
}
