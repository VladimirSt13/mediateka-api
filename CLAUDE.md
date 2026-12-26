# mediateka-api

REST API for a personal list of books, movies, series and games. Express 5, Prisma 7 with SQLite, Zod 4. Node runs the `.ts` files directly; there is no build step. The project runs only locally; there is no deployment.

## Docs

- `PRD.md`: read it before you change behavior of an endpoint or a business rule, and when a task names a product rule (access, completion, rating). It lists the product rules and the open questions.
- `ROADMAP.md`: read it before you pick the next task, and when the user asks what is planned.
- `specs/`: read a feature's spec before you implement or change that feature.
- `docs/openapi.yaml`: update it in the same change when you change an endpoint (route, parameters, body, responses or rules).

## Layout

Each feature folder (`src/auth/`, `src/media/`) has `*.router.ts` (routes and validation), `*.controller.ts` (HTTP in and out), `*.service.ts` (logic and Prisma calls) and `*.schema.ts` (Zod). Put new code in the same shape. Services call Prisma directly; there is no repository layer.

## Reuse these before you write new ones

Helpers:

- `validate({ body, query, params })` in `src/middleware/validate.ts`: validates the request with Zod. The parsed body replaces `req.body`. Read the parsed query and params from `res.locals["query"]` and `res.locals["params"]`.
- `authenticate` in `src/middleware/authenticate.ts`: session middleware. Read the user with `getAuthUser(res)` from the same file.
- `readSessionToken`, `setSessionCookie`, `clearSessionCookie` in `src/middleware/authenticate.ts`: the only code that touches the `session` cookie.
- `hashToken` in `src/helpers/hash-token.ts`: SHA-256 of a session token. Store and look up sessions only by this hash.
- `applyCompletionRule` in `src/media/completion-rule.ts`: the single place for the status, rating and `completedAt` rule. Create and update both go through it.
- `mediaSelect` in `src/media/media.service.ts`: the public shape of a media item. Use it in every media query that returns items.
- `createError(status, message)` from `http-errors`: the way to return 4xx errors. `errorHandler` in `src/middleware/error-handler.ts` turns it into JSON.

Zod schemas:

- `registerSchema`, `loginSchema` in `src/auth/auth.schema.ts`. Emails are lowercased by `emailSchema`.
- `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema` in `src/media/media.schema.ts`. The enum schemas come from the Prisma enums; extend `titleSchema` and `ratingSchema` instead of writing new field rules.
- `envSchema` in `src/config/env.ts` for environment variables.

## Checks

Run all four after a change. The first three only read files.

- `npm run lint`: ESLint with type-checked typescript-eslint rules.
- `npm run typecheck`: `tsc` with `noEmit`.
- `npm run format:check`: Prettier check, Markdown included. Run `npm run format` to fix.
- `npm test`: Vitest. It recreates `test.db` and never touches `dev.db`. It also checks that `docs/openapi.yaml` matches the routes.

## Traps

- Imports between local files end in `.ts` (`./media.schema.ts`). `erasableSyntaxOnly` is on: use union types and `as const` objects in place of `enum`, `namespace` and constructor parameter properties.
- Express 5 makes `req.query` read-only. Read validated query values from `res.locals["query"]`.
- Express 5 forwards errors thrown in async handlers to `errorHandler`. Throw; there is no async wrapper.
- `errorHandler` shows every `HttpError` with status 400 as a body error (`errors.body`). For a field error, throw a `ZodError` with a `path`, as `applyCompletionRule` does.
- `docs/openapi.yaml` describes every endpoint. A change to an endpoint (route, parameters, body, responses, rules) updates its description in the same change. `src/docs/openapi-routes.test.ts` fails when the routes, or the routes that need a session (`authenticate` in code, `security` in the description), differ; it does not check fields or status codes. A new router mounted in `src/app.ts` goes into that test's `describedRouters`.
- Every media query filters by `userId` in `where`. Another user's item answers 404, never 403. For update and delete use `where: { id, userId }`; `deleteMany` with a `count` check gives the 404.
- The database enforces none of the completion and rating rules. They live only in `applyCompletionRule`.
- The Prisma client is generated into `generated/prisma/` (gitignored). Import from `generated/prisma/client.ts` and `generated/prisma/enums.ts`. After a change to `prisma/schema.prisma`, the client must be regenerated before lint and typecheck pass.
- `npm run db:reset` wipes `dev.db` and reseeds it. The seed user is `demo@example.com` / `password123` with 44 items.
- Environment variables: see `.env.example` and `envSchema`. `NODE_ENV` exists only in `envSchema`; `secure` cookies and silent logs depend on it.
