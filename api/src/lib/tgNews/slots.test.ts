import { describe, expect, it } from "vitest";
import { dueSlot } from "./slots";

const at = (iso: string) => new Date(iso);

describe("dueSlot", () => {
  it("RU: 09:00 and 19:00 in Moscow", () => {
    expect(dueSlot("ru", at("2026-12-31T05:59:59Z"))).toBeNull();
    expect(dueSlot("ru", at("2026-12-31T06:00:00Z"))).toEqual({
      key: "2026-12-31-morning", part: "morning", at: at("2026-12-31T06:00:00Z"), previous: at("2026-12-30T16:00:00Z"),
    });
    expect(dueSlot("ru", at("2026-12-31T16:00:00Z"))).toEqual({
      key: "2026-12-31-evening", part: "evening", at: at("2026-12-31T16:00:00Z"), previous: at("2026-12-31T06:00:00Z"),
    });
  });

  it("is due for 3 hours", () => {
    expect(dueSlot("ru", at("2026-12-31T08:59:59Z"))?.part).toBe("morning");
    expect(dueSlot("ru", at("2026-12-31T09:00:00Z"))).toBeNull();
  });

  it("EN: New York, winter and summer time", () => {
    expect(dueSlot("en", at("2027-01-15T14:00:00Z"))?.key).toBe("2027-01-15-morning");
    expect(dueSlot("en", at("2027-01-15T13:59:00Z"))).toBeNull();
    expect(dueSlot("en", at("2027-07-15T13:00:00Z"))?.key).toBe("2027-07-15-morning");
  });

  it("EN: the evening slot falls on the next UTC day but keeps the local date", () => {
    expect(dueSlot("en", at("2027-01-16T00:30:00Z"))?.key).toBe("2027-01-15-evening");
  });

  it("EN: the day the clocks change", () => {
    expect(dueSlot("en", at("2027-03-14T13:00:00Z"))).toMatchObject({
      key: "2027-03-14-morning", at: at("2027-03-14T13:00:00Z"), previous: at("2027-03-14T00:00:00Z"),
    });
  });
});
