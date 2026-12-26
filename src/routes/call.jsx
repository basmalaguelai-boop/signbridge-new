import { createFileRoute, redirect } from "@tanstack/react-router";
import CallExperience from "@/components/call/CallExperience";

export const Route = createFileRoute("/call")({
  ssr: false,
  validateSearch: (search) => {
    const role = search.role === "deaf" || search.role === "hearing" ? search.role : undefined;
    const raw = typeof search.code === "string" ? search.code.trim().toUpperCase().slice(0, 6) : "";
    const start = String(search.start) === "1" ? 1 : undefined;
    return { role, code: raw || undefined, start };
  },
  // Opening the app lands on the home page: the call screen only opens when the
  // visitor actually asked for a call.
  beforeLoad: ({ search }) => {
    if (!search.code && !search.start) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "SignBridge — in a call" },
      {
        name: "description",
        content: "A two-way sign language call: your hands become text on one side, their speech becomes signs on the other.",
      },
    ],
  }),
  component: CallPage,
});

function CallPage() {
  const { role, code, start } = Route.useSearch();
  return (
    <CallExperience initialRole={role ?? null} initialCode={code ?? ""} autoStart={Boolean(start)} />
  );
}