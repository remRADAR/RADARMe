import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * `/auth` is a layout shell — it renders `<Outlet />` and nothing else, so
 * without an index child the URL `/auth` renders a blank page. A blank page is
 * a dead end, and this app does not have dead ends: the visitor is sent to the
 * sign-in door instead.
 */
export const Route = createFileRoute("/auth/")({
  beforeLoad: () => {
    throw redirect({ to: "/auth/login", replace: true });
  },
});
