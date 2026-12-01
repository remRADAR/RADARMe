import { createStart, createMiddleware, createCsrfMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

/**
 * CSRF protection for server functions.
 *
 * Every auth mutation — sign in, register, save profile, verify, onboard, sign
 * out — is a `createServerFn` POST. Those are same-origin RPC endpoints, and
 * without this middleware a third-party page could submit them on a signed-in
 * visitor's behalf. The session cookie is `SameSite=Lax`, which already blocks
 * the common cross-site POST, but Lax is a browser default rather than a
 * guarantee, and it does not cover every navigation shape. This is the
 * server-side check that does not depend on the browser behaving.
 *
 * Scoped to `serverFn` so ordinary page requests are untouched.
 */
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware, errorMiddleware],
}));
