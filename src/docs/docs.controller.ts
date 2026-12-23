import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextFunction, Request, Response } from "express";

// The OpenAPI description lives at the project root, in docs/openapi.yaml.
const OPENAPI_FILE = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);
const PAGE_FILE = fileURLToPath(new URL("./swagger-ui.html", import.meta.url));
const SWAGGER_UI_DIR = dirname(
  fileURLToPath(import.meta.resolve("swagger-ui-dist/package.json")),
);

// Only the files the page loads; the rest of swagger-ui-dist stays hidden.
export const SWAGGER_UI_ASSETS = [
  "swagger-ui.css",
  "swagger-ui-bundle.js",
] as const;

// Sends one fixed file. A file that cannot be read is a server fault: the
// error goes to errorHandler as a plain Error, which logs it and answers 500
// without the path on disk.
export function sendFixedFile(file: string) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    res.sendFile(file, (error) => {
      if (error) {
        next(new Error(`Cannot send ${file}`, { cause: error }));
      }
    });
  };
}

export const page = sendFixedFile(PAGE_FILE);

export const openapi = sendFixedFile(OPENAPI_FILE);

export function asset(file: (typeof SWAGGER_UI_ASSETS)[number]) {
  return sendFixedFile(join(SWAGGER_UI_DIR, file));
}
