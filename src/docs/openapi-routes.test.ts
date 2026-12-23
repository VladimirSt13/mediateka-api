import { readFileSync } from "node:fs";
import type { Router } from "express";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { authRouter } from "../auth/auth.router.ts";
import { mediaRouter } from "../media/media.router.ts";
import { authenticate } from "../middleware/authenticate.ts";

// The routers described in docs/openapi.yaml, with their prefixes in app.ts.
const describedRouters: [string, Router][] = [
  ["/auth", authRouter],
  ["/media", mediaRouter],
];

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

// One route, such as "GET /media/{id}", and whether it needs a session.
type DescribedRoute = { route: string; needsSession: boolean };

// "/media" + "/:id" -> "/media/{id}"; a router's "/" is the prefix itself.
function toOpenApiPath(prefix: string, path: string): string {
  const full = path === "/" ? prefix : `${prefix}${path}`;
  return full.replace(/:(\w+)/g, "{$1}");
}

// A route needs a session when `authenticate` runs before its handler: as
// router middleware above it (`router.use(authenticate)`) or in the route.
function routesInCode(): DescribedRoute[] {
  return describedRouters.flatMap(([prefix, router]) => {
    let routerAuthenticates = false;
    return router.stack.flatMap((layer) => {
      const route = layer.route;
      if (route === undefined) {
        routerAuthenticates ||= layer.handle === authenticate;
        return [];
      }
      const needsSession =
        routerAuthenticates ||
        route.stack.some((routeLayer) => routeLayer.handle === authenticate);
      const methods = Object.keys(
        (route as unknown as { methods: Record<string, boolean> }).methods,
      );
      return methods
        .filter((method) => HTTP_METHODS.includes(method))
        .map((method) => ({
          route: `${method.toUpperCase()} ${toOpenApiPath(prefix, route.path)}`,
          needsSession,
        }));
    });
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// A described operation needs a session when it lists a security requirement.
function routesInDescription(): DescribedRoute[] {
  const document: unknown = parse(
    readFileSync(new URL("../../docs/openapi.yaml", import.meta.url), "utf8"),
  );
  if (!isObject(document) || !isObject(document["paths"])) {
    throw new Error("docs/openapi.yaml has no paths");
  }
  return Object.entries(document["paths"]).flatMap(([path, item]) =>
    isObject(item)
      ? Object.entries(item)
          .filter(([key]) => HTTP_METHODS.includes(key))
          .map(([method, operation]) => {
            const security = isObject(operation)
              ? operation["security"]
              : undefined;
            return {
              route: `${method.toUpperCase()} ${path}`,
              needsSession: Array.isArray(security) && security.length > 0,
            };
          })
      : [],
  );
}

function byRoute(a: DescribedRoute, b: DescribedRoute): number {
  return a.route.localeCompare(b.route);
}

describe("docs/openapi.yaml", () => {
  it("describes every route in the code, and only those", () => {
    const described = routesInDescription().map(({ route }) => route);
    const inCode = routesInCode().map(({ route }) => route);

    expect(described.sort()).toEqual(inCode.sort());
  });

  it("marks with security exactly the routes that need a session", () => {
    expect(routesInDescription().sort(byRoute)).toEqual(
      routesInCode().sort(byRoute),
    );
  });
});
