import { Link, Outlet } from "@tanstack/react-router";
import SignBridgeMark from "@/components/SignBridgeMark";

const NAV = [
  { to: "/", label: "Home" },
  { to: "/vocabulary", label: "Vocabulary" },
  { to: "/recognition", label: "Recognition" },
  { to: "/translate-test", label: "Translate" },
  { to: "/about", label: "About" },
  { to: "/submission", label: "Write-up" },
];

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <SignBridgeMark className="h-9 w-9" />
            <span className="font-heading text-[17px] font-semibold tracking-tight text-foreground">
              Sign<span className="text-primary">Bridge</span>
            </span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "rounded-full px-3 py-2 text-sm font-medium bg-secondary text-foreground" }}
                activeOptions={{ exact: item.to === "/" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border/70">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-xl leading-relaxed">
            SignBridge is a prototype: 13 signs are read by the model, anything else is spelled letter by letter. It is
            not an interpreter and does not replace a qualified sign language interpreter.
          </p>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground/80">AI + Languages track</p>
        </div>
      </footer>
    </div>
  );
}