import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { errorHandler } from "../middleware/error-handler.ts";
import { sendFixedFile } from "./docs.controller.ts";

const BAD_COOKIE = "session=not-a-real-token";

describe("GET /docs", () => {
  it.each(["/docs", "/docs/"])(
    "shows the Swagger UI page at %s",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(200);
      expect(res.type).toBe("text/html");
      expect(res.text).toContain("SwaggerUIBundle");
    },
  );

  it("opens with an invalid session cookie", async () => {
    const res = await request(app).get("/docs").set("Cookie", BAD_COOKIE);

    expect(res.status).toBe(200);
  });

  it("loads nothing from other hosts", async () => {
    const res = await request(app).get("/docs");

    expect(res.text).not.toMatch(/(src|href)="(https?:)?\/\//);
  });

  it("serves every file the page loads", async () => {
    const page = await request(app).get("/docs");
    const files = [...page.text.matchAll(/(?:src|href)="([^"]+)"/g)].map(
      (match) => match[1] ?? "",
    );

    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const res = await request(app).get(file);
      expect(res.status, file).toBe(200);
    }
  });
});

describe("GET /docs/openapi.yaml", () => {
  it("returns the OpenAPI description", async () => {
    const res = await request(app)
      .get("/docs/openapi.yaml")
      .set("Cookie", BAD_COOKIE);

    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^openapi: 3\./);
  });
});

describe("other requests under /docs", () => {
  it.each([
    ["get", "/docs/nope"],
    ["get", "/docs/assets/index.html"],
    ["post", "/docs"],
    ["post", "/docs/openapi.yaml"],
    ["put", "/docs"],
    ["patch", "/docs/openapi.yaml"],
    ["delete", "/docs"],
  ] as const)("%s %s answers 404", async (method, path) => {
    const res = await request(app)[method](path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });
});

describe("a docs file that cannot be read", () => {
  it("answers 500 without the path on disk", async () => {
    const missing = join(tmpdir(), "mediateka-missing", "openapi.yaml");
    const testApp = express();
    testApp.get("/file", sendFixedFile(missing));
    testApp.use(errorHandler);

    const res = await request(testApp).get("/file");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Internal server error" });
  });
});
