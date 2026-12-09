import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { RouterErrorComponent, RouterNotFoundComponent } from "@/components/router/RouterFallbacks";
import { routeTree } from "./routeTree.gen";
import { RouterErrorComponent, RouterNotFoundComponent } from "./components/router/RouterFallbacks";

/** Parse query strings defensively so malformed or test-only parameters never prevent boot. */
function parseSearch(search: string): Record<string, string | string[]> {
  try {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    const result: Record<string, string | string[]> = {};
    for (const [key, value] of params) {
      const previous = result[key];
      result[key] =
        previous === undefined
          ? value
          : Array.isArray(previous)
            ? [...previous, value]
            : [previous, value];
    }
    return result;
  } catch (error) {
    console.warn("[RADARMe] Ignoring invalid search parameters", error);
    return {};
  }
}

export const getRouter = () => {
  const queryClient = new QueryClient();

  return createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    parseSearch,
    defaultErrorComponent: RouterErrorComponent,
    defaultNotFoundComponent: RouterNotFoundComponent,
  });
};
