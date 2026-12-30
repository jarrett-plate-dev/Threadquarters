/** People of your own get in whichever way you put them there, see tools/ready. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ownPeopleDir } from "../packages/server/src/config.ts";
import { PEOPLE, bringInPeople } from "../tools/ready/people.mjs";

/** Holds you.glb from 2020, and all it says is "you". */
const ZIP = "UEsDBBQACAAIAAAAIVAAAAAAAAAAAAAAAAAHACAAeW91LmdsYnV4CwABBAAAAAAEAAAAAFVUDQAHYDUMXmA1DF7IlDFrq8wvBQBQSwcIFnhrZgUAAAADAAAAUEsBAhQDFAAIAAgAAAAhUBZ4a2YFAAAAAwAAAAcAGAAAAAAAAAAAALaBAAAAAHlvdS5nbGJ1eAsAAQQAAAAABAAAAABVVAUAAWA1DF5QSwUGAAAAAAEAAQBNAAAAWgAAAAAA";

let project: string;
const you = () => join(project, PEOPLE, "you.glb");
const putZip = () => writeFileSync(join(project, `${PEOPLE}.zip`), Buffer.from(ZIP, "base64"));
const putFolder = (when: Date) => {
  mkdirSync(join(project, PEOPLE));
  writeFileSync(you(), "somebody else");
  utimesSync(you(), when, when);
};

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "office ready "));
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => rmSync(project, { recursive: true }));

it("does nothing when there are none", () => {
  expect(bringInPeople(project)).toBe(false);
  expect(existsSync(join(project, PEOPLE))).toBe(false);
});

it("takes them as a folder", () => {
  putFolder(new Date());
  expect(bringInPeople(project)).toBe(true);
});

it("takes them as a zip, and unzips it once", () => {
  putZip();
  expect(bringInPeople(project)).toBe(true);
  expect(readFileSync(you(), "utf8")).toBe("you");
  writeFileSync(you(), "changed since");
  expect(bringInPeople(project)).toBe(true);
  expect(readFileSync(you(), "utf8")).toBe("changed since");
});

it("takes newer ones from a new zip", () => {
  putFolder(new Date(2020, 0));
  putZip();
  expect(bringInPeople(project)).toBe(true);
  expect(readFileSync(you(), "utf8")).toBe("you");
});

it("puts them where the office looks", () => {
  expect(basename(ownPeopleDir)).toBe(PEOPLE);
});
