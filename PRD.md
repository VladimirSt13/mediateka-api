# Mediateka: product requirements

## Product

Mediateka is a REST API for a personal list of books, movies, series and games. A user keeps track of what they plan to read, watch or play, what is in progress and what is done, and rates what they finished. There is no frontend; clients call the API. The project runs only locally.

## Users

- Each user is one person who keeps their own personal list.
- Users never see each other's items. There are no roles and no shared lists.

## Features

- Account: register, log in, log out of the current session, read the current user.
- Media items: create, read one, list, update, delete.
- List: filter by status and by type (one value each), pages of up to 100 items, newest first by default, or sorted by rating on request (highest or lowest first; unrated items last).
- API documentation: a Swagger UI page at `/docs` and the OpenAPI description at `/docs/openapi.yaml`. Both are open without a session.

There are no other features.

## Business rules

Rules from the customer:

- A user sees and changes only their own items.
- A rating is an integer from 1 to 5.
- Only completed items have a rating.

Rules in the code that implement or support them:

- Another user's item answers 404.
- A rating sent for an item that is not completed gives 400.
- When an item leaves completed, its rating and `completedAt` are cleared.
- A completed item may have no rating. A rating cannot be cleared while the item stays completed.
- `completedAt` is set only by the server, to the current time, each time the status becomes completed. While the item stays completed, `completedAt` does not change.
- A media item has a title (1 to 100 characters after trimming), a type (book, movie, series, game) and a status (planned, in_progress, completed). The default status is planned.
- Titles do not have to be unique.
- Deleting an item removes it for good.
- An email is unique and stored in lowercase. A duplicate email gives 409.
- A password has at least 8 characters.
- A wrong email and a wrong password give the same 401 answer.
- A session lasts 7 days. Logging in creates a new session and keeps the others.
- Error messages are in English.

There are no other rules.

## Open questions

There are no open questions.
