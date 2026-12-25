# Sort the list by rating

## Goal

A user sees their best or worst rated items first in `GET /media`, without changing how the list looks for clients that do not ask for it.

Terms used below:

- **Rated item**: an item with a rating (1 to 5). Only completed items can be rated.
- **Unrated item**: an item without a rating: every planned and in_progress item, and a completed item with no rating.
- **Default order**: the order `GET /media` uses today, newest first.

## Done when

Choosing the order:

- Without `sort` and `order`, `GET /media` returns items in the default order, exactly as today.
- `sort=rating&order=desc` sorts by rating from the highest to the lowest.
- `sort=rating&order=asc` sorts by rating from the lowest to the highest.
- `sort=rating` without `order` sorts from the highest to the lowest, as `order=desc`.
- The response has the same shape as today. It does not state which order was applied.

The order of a sorted list:

- Rated items come first, ordered by rating in the chosen direction.
- Unrated items come after all rated items, in both directions.
- Items with the same rating keep the default order among themselves. Unrated items keep the default order among themselves. The direction of the rating sort does not change this.

Working with the other list options:

- The sort works together with the `status` filter and with `page` and `perPage`. The filter picks the items, the sort orders them, and the page is cut from the sorted result.
- `totalItems` and `totalPages` are the same as for the same request without the sort.
- The list shows only the current user's items, as today.

## Edge cases

- A `sort` value other than `rating`, or an `order` value other than `asc` and `desc`, answers 400 with a query error, as an invalid `status` does today. An empty value counts as unknown.
- `order` without `sort=rating` answers 400 with a query error.
- A list with no rated items (for example, with `status=planned`) comes back in the default order.
- With `status=completed`, completed items with no rating come after the rated ones.
- A page past the last page answers as it does today for the unsorted list.
- A user with no items gets an empty list, as today.

## Out of scope

- Sorting by any other field (title, `completedAt`, type and so on).
- Filtering by type. It is a separate task in `ROADMAP.md`.
- Filtering by rating (for example, only items rated 4 or higher).
- Sorting by more than one field chosen by the client. Ties are always broken by the default order.
- Any change to the default order or to the other list options.

## Open questions

- Error message language: `PRD.md` leaves it open, and the 400 answers here follow that decision.
