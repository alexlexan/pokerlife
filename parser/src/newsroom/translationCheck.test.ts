import { describe, it, expect } from "vitest";
import { checkTranslation, extractNumbers } from "./translationCheck";

const tollerene = { slug: "benjamin-tollerene", nameEn: "Benjamin Tollerene", nameRu: "Бен Толлерин" };
const messere = { slug: "owen-messere", nameEn: "Owen Messere", nameRu: null };

describe("extractNumbers", () => {
  it("reads RU and EN money the same way", () => {
    expect(extractNumbers("забрал $404,489 и $3,4 млн, 404 489")).toEqual(["404489", "3400000"]);
    expect(extractNumbers("took $404,489 and $3.4 million")).toEqual(["404489", "3400000"]);
  });
  it("compares amounts by value across K/M/млн and full forms", () => {
    expect(extractNumbers("турнир за $50K, приз $1,5 млн, 1 342 входа")).toEqual(["1342", "50000", "1500000"]);
    expect(extractNumbers("the $50,000 event, a $1.5M prize, 1,342 entries")).toEqual(["1342", "50000", "1500000"]);
    expect(extractNumbers("$100K Main Event, 5 Mystery")).toEqual(["100000"]);
    expect(extractNumbers("Дали $121к, выиграл больше 1,5 миллионов, 2 тысячи")).toEqual(["2000", "121000", "1500000"]);
  });
  it("skips small integers that are often spelled out", () => {
    expect(extractNumbers("6-е место, 3-бет, день 1, 24 призовых")).toEqual(["24"]);
  });
});

describe("checkTranslation", () => {
  it("flags quote marks of the other language", () => {
    const issues = checkTranslation({ text: 'Никита "Inner" Кузнецов' }, { text: "Nikita «Inner» Kuznetsov" }, []);
    expect(issues.map((i) => i.kind)).toEqual(["quotes", "quotes"]);
  });

  it("passes a faithful translation", () => {
    const ru = { title: "Messere обыграл Толлерина", text: "Messere начал с победы над Толлерином и забрал $340,000." };
    const en = { title: "Messere beats Tollerene", text: "Messere opened by beating Tollerene and took $340,000." };
    expect(checkTranslation(ru, en, [tollerene, messere])).toEqual([]);
  });

  it("flags a number present in one language only", () => {
    const issues = checkTranslation({ text: "Он выиграл $119,872 и $3,4 млн." }, { text: "He won $119,782 and $3.4 million." }, []);
    expect(issues).toEqual([
      { kind: "numbers", message: "only in RU: 119872" },
      { kind: "numbers", message: "only in EN: 119782" },
    ]);
  });

  it("flags Latin in RU for a player who has nameRu, and a missing EN name", () => {
    const issues = checkTranslation({ text: "Tollerene выиграл." }, { text: "Ben won." }, [tollerene]);
    expect(issues.map((i) => i.message)).toEqual([
      'benjamin-tollerene: RU has Latin "Tollerene", the base has nameRu "Бен Толлерин"',
      'benjamin-tollerene: named in RU, but EN has no "Tollerene" (nameEn "Benjamin Tollerene")',
    ]);
  });

  it("accepts Latin in RU for a player without nameRu (names.md, rule 1)", () => {
    expect(checkTranslation({ text: "Owen Messere выиграл." }, { text: "Owen Messere won." }, [messere])).toEqual([]);
  });

  it("flags Cyrillic left in EN", () => {
    expect(checkTranslation({ text: "Он выиграл." }, { text: "He won the турнир." }, [])).toEqual([
      { kind: "cyrillic", message: "Cyrillic in EN: турнир" },
    ]);
  });
});
