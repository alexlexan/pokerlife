import { expect, it } from "vitest";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";

const keys = (o: unknown, prefix = ""): string[] =>
  o && typeof o === "object" ? Object.entries(o).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k)) : [prefix];

it("ru.json and en.json have the same keys", () => {
  expect(keys(en).sort()).toEqual(keys(ru).sort());
});
