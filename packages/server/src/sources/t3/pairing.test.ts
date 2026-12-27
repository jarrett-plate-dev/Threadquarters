import { describe, expect, it } from "vitest";
import { readPairingLink } from "./pairing.ts";

describe("a pairing link", () => {
  const read = { origin: "https://mac.example.ts.net", code: "ABCD2345EFGH" };

  it("is read as t3 pair prints it", () => {
    expect(readPairingLink(" https://mac.example.ts.net/pair#token=ABCD2345EFGH\n")).toEqual(read);
    expect(readPairingLink("t3code://pair?pairingUrl=https%3A%2F%2Fmac.example.ts.net%2Fpair%23token%3DABCD2345EFGH")).toEqual(read);
  });

  it("keeps the port, for a computer where 443 is taken", () => {
    expect(readPairingLink("https://mac.example.ts.net:4443/pair#token=ABCD2345EFGH").origin).toBe("https://mac.example.ts.net:4443");
  });

  it.each(["ABCD2345EFGH","https://mac.example.ts.net/pair", "file:///pair#token=ABCD2345EFGH", ""])("isn't %j", (text) => {
    expect(() => readPairingLink(text)).toThrow(/pairing link/);
  });
});
