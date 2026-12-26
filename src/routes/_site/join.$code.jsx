import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_site/join/$code")({
  head: () => ({
    meta: [
      { title: "Joining a SignBridge call" },
      { name: "description", content: "Join a SignBridge call with the six-character room code you were given." },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { code } = Route.useParams();
  return <Navigate to="/call" search={{ code: code.toUpperCase().slice(0, 6) }} replace />;
}