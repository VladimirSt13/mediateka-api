# API documentation

## Goal

A person who runs the API locally can read how every endpoint behaves and try it from a browser, without reading the code. The description stays in step with the code: a change to an endpoint and the change to its description land together.

## Done when

Serving:

- `GET /docs` shows a Swagger UI page for the API. `GET /docs/` shows the same page.
- `GET /docs/openapi.yaml` returns the OpenAPI description, kept in the repository as `docs/openapi.yaml`.
- Both answer without a session.
- Both answer in every `NODE_ENV` (`development`, `test`, `production`).
- The page works with no internet connection: it loads nothing from outside the local server.

Content of the description:

- It describes every current route, and only those: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- Each route lists its parameters, request body and success response, with the same fields, types and limits the API applies.
- Each route lists every error status it can return (400, 401, 404, 409) with the body shape: `{ message }`, and `{ message, errors }` for 400. Each error has an example that matches a real response.
- A 500 response is described once and shared by all routes.
- Each route states, in short, the PRD.md business rules that apply to it. For example: a rating only on completed items; `completedAt` set by the server; leaving completed clears rating and `completedAt`; another user's item answers 404; a session lasts 7 days.
- All text is in English.

Trying it out:

- A person calls `POST /auth/login` from the page. The browser keeps the `session` cookie, and the next calls from the page to protected routes (`/auth/me`, `/media`) succeed.
- The API behaves the same for calls from the page as for any other client.
- The page has no Authorize button and no lock icons: logging in on the page goes only through `POST /auth/login`. The description itself still marks the routes that need the session cookie.

Keeping it in step:

- A project check fails when a route exists in the code but not in the description, or in the description but not in the code.
- A project check fails when the routes that need a session differ between the code and the description.
- `CLAUDE.md` states that a change to an endpoint updates its description in the same change.
- `README.md` links to `http://localhost:3000/docs`.

## Edge cases

- Any other path under `/docs`, except the files the Swagger UI page loads from `/docs/assets/`, answers 404 with `{"message":"Route not found"}`, like any unknown route.
- A method other than `GET`, `HEAD` and `OPTIONS` on `/docs` or `/docs/openapi.yaml` (for example `POST /docs`) answers 404 with `{"message":"Route not found"}`. `HEAD` and `OPTIONS` answer as they do for every `GET` route of the API.
- A missing `docs/openapi.yaml`, or one that is not valid YAML, makes the project check fail. The server starts as usual.
- When a docs file cannot be read, its request answers 500 with `{"message":"Internal server error"}`, without the path on disk, and the error goes to the log.
- A protected route called from the page before login answers 401, as it does for any client.
- A missing, expired or invalid `session` cookie does not block `/docs` or `/docs/openapi.yaml`.

## Out of scope

- Sorting the list by rating and filtering it by type. Their descriptions come with those ROADMAP.md tasks.
- Describing `/docs` and `/docs/openapi.yaml` inside the OpenAPI description.
- A check that response fields and status codes match the description. The check covers only the list of routes and which of them need a session.
- Logging in from the page by pasting a token.
- Any change to existing endpoint behavior.
- Keeping the session from the page with `NODE_ENV=production` over plain `http://localhost`, where the `session` cookie is `secure`. Trying it out is required only in `development`.
- Full validation of `docs/openapi.yaml` against the OpenAPI standard.

## Open questions

- Error message language: PRD.md leaves it open, and the error examples in the description follow that decision.
