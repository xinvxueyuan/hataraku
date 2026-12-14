import { describe, expect, it } from "vite-plus/test";

import { dateFromDay, newestDate, newestDateByKey } from "./content-dates.ts";

const JANUARY = new Date("2026-01-01T00:00:00Z");
const DECEMBER = new Date("2026-12-01T00:00:00Z");

describe("content dates", () => {
  it("picks the newest date and ignores missing ones", () => {
    expect(newestDate([])).toBeNull();
    expect(newestDate([null, undefined])).toBeNull();
    expect(newestDate([JANUARY, null, DECEMBER, undefined])).toBe(DECEMBER);
    expect(newestDate([new Date("invalid"), DECEMBER])).toBe(DECEMBER);
    expect(newestDate([new Date("invalid")])).toBeNull();
  });

  it("reads a Shanghai calendar day", () => {
    expect(dateFromDay("2026-12-14")?.toISOString()).toBe(
      "2026-12-13T16:00:00.000Z"
    );
    expect(
      [null, "not-a-day", "2026-02-30", "2026-02-29"].map(dateFromDay)
    ).toStrictEqual([null, null, null, null]);
    expect(dateFromDay("2024-02-29")?.toISOString()).toBe(
      "2024-02-28T16:00:00.000Z"
    );
    expect(dateFromDay("0099-01-01")?.toISOString()).toBe(
      "0098-12-31T16:00:00.000Z"
    );
  });

  it("keeps the newest date for each key", () => {
    const items = [
      { date: JANUARY, keys: ["a", "b"] },
      { date: DECEMBER, keys: ["b"] },
      { date: null, keys: ["c"] },
      { date: new Date("invalid"), keys: ["d"] },
    ];

    const dates = newestDateByKey(
      items,
      (item) => item.keys,
      (item) => item.date
    );

    expect([...dates]).toStrictEqual([
      ["a", JANUARY],
      ["b", DECEMBER],
    ]);
  });
});
