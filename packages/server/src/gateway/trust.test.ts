import { describe, expect, it } from "vitest";
import { readTailnet } from "./tailnet.ts";
import { Doorkeeper } from "./trust.ts";

const HERE = { host: "127.0.0.1:4180", origin: "http://127.0.0.1:4180" };
const TAILNET = { host: "pc.example.ts.net:4180", owner: "you@example.com" };
/** What Tailscale passes on when you open the office on your phone. */
const PHONE = {
  host: "pc.example.ts.net:4180",
  origin: "https://pc.example.ts.net:4180",
  "tailscale-user-login": "you@example.com",
  "x-forwarded-host": "pc.example.ts.net:4180",
  "x-forwarded-proto": "https",
};

describe("on this PC", () => {
  const door = new Doorkeeper(null);

  it("lets in its own page", () => {
    expect(door.isFromOfficePage(HERE)).toBe(true);
    expect(door.isFromOfficePage({ host: "localhost:4180", origin: "http://localhost:4180" })).toBe(true);
  });

  it("keeps out other websites, and programs that don't say who they are", () => {
    for (const origin of ["https://evil.example", "http://127.0.0.1:9999", "http://127.0.0.1:4180.evil.example", "null"]) {
      expect(door.isFromOfficePage({ ...HERE, origin })).toBe(false);
    }
    expect(door.isFromOfficePage({ host: "127.0.0.1:4180" })).toBe(false);
  });

  it("keeps out a website's name that points at this PC", () => {
    expect(door.isAddressedToOffice({ host: "evil.example:4180" })).toBe(false);
    expect(door.isAddressedToOffice({})).toBe(false);
  });
});

describe("over Tailscale", () => {
  const door = new Doorkeeper(TAILNET);

  it("lets you in from another device", () => {
    expect(door.isAddressedToOffice(PHONE)).toBe(true);
    expect(door.isFromOfficePage(PHONE)).toBe(true);
    expect(door.isFromOfficePage(HERE)).toBe(true);
  });

  it("keeps out somebody else, and devices that belong to nobody", () => {
    const { "tailscale-user-login": _, ...nobody } = PHONE;
    for (const visitor of [nobody, { ...PHONE, "tailscale-user-login": "guest@example.com" }, { ...PHONE, "tailscale-user-login": "" }]) {
      expect(door.isAddressedToOffice(visitor)).toBe(false);
      expect(door.isFromOfficePage(visitor)).toBe(false);
    }
  });

  it("keeps out somebody else who claims to be on this PC", () => {
    expect(door.isAddressedToOffice({ ...PHONE, "tailscale-user-login": "guest@example.com", host: "127.0.0.1:4180" })).toBe(false);
    expect(door.isFromOfficePage({ ...HERE, "x-forwarded-host": "127.0.0.1:4180" })).toBe(false);
  });

  it("keeps out other websites on your phone", () => {
    expect(door.isFromOfficePage({ ...PHONE, origin: "https://evil.example" })).toBe(false);
    expect(door.isFromOfficePage({ ...PHONE, origin: "https://pc.example.ts.net" })).toBe(false);
  });

  it("stays shut without Tailscale", () => {
    expect(new Doorkeeper(null).isAddressedToOffice(PHONE)).toBe(false);
  });
});

describe("asking Tailscale who you are", () => {
  const status = { BackendState: "Running", Self: { DNSName: "PC.example.ts.net.", UserID: 7 }, User: { 7: { LoginName: "You@example.com" }, 8: { LoginName: "guest@example.com" } } };

  it("finds the address and the owner", () => {
    expect(readTailnet(status)).toEqual(TAILNET);
  });

  it("finds nobody when it is off, tagged, or says something unexpected", () => {
    expect(readTailnet({ ...status, BackendState: "Stopped" })).toBe(null);
    expect(readTailnet({ ...status, Self: { ...status.Self, Tags: ["tag:server"] } })).toBe(null);
    expect(readTailnet({})).toBe(null);
  });
});
