# Filter the list by type

## Goal

A user sees only their books, movies, series or games in `GET /media`, without changing how the list looks for clients that do not ask for it.

Terms used below:

- **Type**: the type of a media item: `book`, `movie`, `series` or `game`.
- **Type filter**: the `type` query parameter of `GET /media`.

## Done when

Choosing the type:

- Without `type`, `GET /media` returns the same list as today.
- `type=<value>` returns only the items of that type.
- One request filters by one type.
- The response has the same shape as today. It does not state which filter was applied.

Working with the other list options:

- The type filter works together with the `status` filter, with `sort` and `order`, and with `page` and `perPage`. The filters pick the items, the sort orders them, and the page is cut from the sorted result.
- `totalItems` and `totalPages` count only the items that pass the filters.
- The list shows only the current user's items, as today.

## Edge cases

- A `type` value other than `book`, `movie`, `series` and `game` answers 400 with a query error, as an invalid `status` does today. An empty value and a value in another case (for example, `Book`) count as unknown.
- `type` given more than once answers 400 with a query error, also when the values are the same (`type=book&type=book`).
- A user with no items of the chosen type gets 200 with an empty `items`, `totalItems: 0` and `totalPages: 0`, as a user with no items does today.
- A page past the last page of a filtered list answers as it does today for the unfiltered list: 200 with an empty `items` and the totals of the filtered list.

## Out of scope

- Filtering by more than one type in one request.
- Filtering by more than one status in one request.
- Counts of items per type in the response.
- Any change to the default order, to the rating sort, to the page limits or to the response shape.

## Open questions

There are no open questions.
