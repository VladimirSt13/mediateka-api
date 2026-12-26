import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });
});

describe("GET /media sorted by rating", () => {
  // Created in this order, so the default order is the reverse.
  beforeEach(async () => {
    const items = [
      { title: "Good", status: "completed", rating: 3 },
      { title: "Best old", status: "completed", rating: 5 },
      { title: "Unrated done", status: "completed" },
      { title: "Planned", status: "planned" },
      { title: "Bad", status: "completed", rating: 1 },
      { title: "Best new", status: "completed", rating: 5 },
      { title: "Playing", status: "in_progress" },
    ];
    for (const item of items) {
      await agent.post("/media").send({ type: "book", ...item });
    }
  });

  function titles(res: request.Response): string[] {
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("sorts from the highest rating with unrated items last", async () => {
    const res = await agent.get("/media?sort=rating&order=desc");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual([
      "Best new",
      "Best old",
      "Good",
      "Bad",
      "Playing",
      "Planned",
      "Unrated done",
    ]);
  });

  it("sorts from the lowest rating with unrated items last", async () => {
    const res = await agent.get("/media?sort=rating&order=asc");

    expect(titles(res)).toEqual([
      "Bad",
      "Good",
      "Best new",
      "Best old",
      "Playing",
      "Planned",
      "Unrated done",
    ]);
  });

  it("sorts from the highest rating when order is missing", async () => {
    const withoutOrder = await agent.get("/media?sort=rating");
    const desc = await agent.get("/media?sort=rating&order=desc");

    expect(titles(withoutOrder)).toEqual(titles(desc));
  });

  it("keeps the default order without sort", async () => {
    const res = await agent.get("/media");

    expect(titles(res)).toEqual([
      "Playing",
      "Best new",
      "Bad",
      "Planned",
      "Unrated done",
      "Best old",
      "Good",
    ]);
  });

  it("keeps the default order when no item is rated", async () => {
    const res = await agent.get("/media?status=planned&sort=rating");

    expect(titles(res)).toEqual(["Planned"]);
  });

  it("puts completed items without a rating last within a status", async () => {
    const res = await agent.get(
      "/media?status=completed&sort=rating&order=asc",
    );

    expect(titles(res)).toEqual([
      "Bad",
      "Good",
      "Best new",
      "Best old",
      "Unrated done",
    ]);
  });

  it("cuts the page from the sorted list with unchanged totals", async () => {
    const sorted = await agent.get(
      "/media?status=completed&sort=rating&page=2&perPage=2",
    );
    const unsorted = await agent.get(
      "/media?status=completed&page=2&perPage=2",
    );

    expect(titles(sorted)).toEqual(["Good", "Bad"]);
    expect(sorted.body).toMatchObject({
      page: 2,
      perPage: 2,
      totalItems: 5,
      totalPages: 3,
    });
    expect(sorted.body).toMatchObject({
      totalItems: (unsorted.body as { totalItems: number }).totalItems,
      totalPages: (unsorted.body as { totalPages: number }).totalPages,
    });
  });

  it("lists only the user's own items", async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent
      .post("/media")
      .send({ title: "Theirs", type: "book", status: "completed", rating: 5 });

    const res = await agent.get("/media?sort=rating");

    expect(titles(res)).not.toContain("Theirs");
    expect(res.body).toMatchObject({ totalItems: 7 });
  });

  it.each([
    ["an unknown sort", "sort=title", "sort"],
    ["an empty sort", "sort=", "sort"],
    ["an unknown order", "sort=rating&order=up", "order"],
    ["an empty order", "sort=rating&order=", "order"],
    ["order without sort", "order=asc", "order"],
  ])("rejects %s", async (_case, query, field) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty(`errors.${field}`);
  });
});

describe("GET /media filtered by type", () => {
  // Created in this order, so the default order is the reverse.
  beforeEach(async () => {
    const items = [
      { title: "Dune", type: "book", status: "completed", rating: 4 },
      { title: "Alien", type: "movie", status: "completed", rating: 5 },
      { title: "Emma", type: "book", status: "planned" },
      { title: "Hades", type: "game", status: "in_progress" },
      { title: "Ulysses", type: "book", status: "completed", rating: 2 },
      { title: "Odyssey", type: "book", status: "completed", rating: 5 },
    ];
    for (const item of items) {
      await agent.post("/media").send(item);
    }
  });

  function titles(res: request.Response): string[] {
    return (res.body as { items: { title: string }[] }).items.map(
      (item) => item.title,
    );
  }

  it("returns only items of the type with their totals", async () => {
    const res = await agent.get("/media?type=book&perPage=3");

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Odyssey", "Ulysses", "Emma"]);
    expect(res.body).toMatchObject({ totalItems: 4, totalPages: 2 });
  });

  it("keeps the whole list without type", async () => {
    const res = await agent.get("/media");

    expect(res.body).toMatchObject({ totalItems: 6 });
  });

  it("works with status, sort and pages together", async () => {
    const res = await agent.get(
      "/media?type=book&status=completed&sort=rating&order=asc&page=2&perPage=2",
    );

    expect(titles(res)).toEqual(["Odyssey"]);
    expect(res.body).toMatchObject({
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("returns an empty list when the user has no items of the type", async () => {
    const res = await agent.get("/media?type=series");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      totalItems: 0,
      totalPages: 0,
    });
  });

  it("returns an empty page past the last page with the filtered totals", async () => {
    const res = await agent.get("/media?type=book&page=3&perPage=2");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      items: [],
      page: 3,
      totalItems: 4,
      totalPages: 2,
    });
  });

  it("lists only the user's own items", async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Theirs", type: "book" });

    const res = await agent.get("/media?type=book");

    expect(titles(res)).not.toContain("Theirs");
    expect(res.body).toMatchObject({ totalItems: 4 });
  });

  it.each([
    ["an unknown type", "type=podcast"],
    ["an empty type", "type="],
    ["a type in another case", "type=Book"],
    ["two different types", "type=book&type=movie"],
    ["the same type twice", "type=book&type=book"],
  ])("rejects %s", async (_case, query) => {
    const res = await agent.get(`/media?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.type");
  });

  it("rejects a repeated status", async () => {
    const res = await agent.get("/media?status=planned&status=planned");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.status");
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });
});
