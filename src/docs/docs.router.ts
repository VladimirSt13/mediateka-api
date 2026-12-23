import { Router } from "express";
import { SWAGGER_UI_ASSETS, asset, openapi, page } from "./docs.controller.ts";

// Open without a session: no authenticate here.
export const docsRouter = Router();

docsRouter.get("/", page);
docsRouter.get("/openapi.yaml", openapi);
for (const file of SWAGGER_UI_ASSETS) {
  docsRouter.get(`/assets/${file}`, asset(file));
}
