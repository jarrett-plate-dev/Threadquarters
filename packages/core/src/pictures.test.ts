import { expect, it } from "vitest";
import { pictureAddress, picturesInWords, replacePictures, showPicture } from "./pictures.ts";

it("finds pictures in a text, also when their path has spaces and brackets", () => {
  const found: string[] = [];
  const text = "Before ![One](C:\\my shots\\a (1).png) and ![](</tmp/b c.png>)\nbut not [a link](x.png)";
  const rest = replacePictures(text, ({ name, address }) => {
    found.push(`${name}: ${address}`);
    return "#";
  });
  expect(found).toEqual(["One: C:\\my shots\\a (1).png", ": /tmp/b c.png"]);
  expect(rest).toBe("Before # and #\nbut not [a link](x.png)");
});

it("leaves a picture alone that somebody only quotes", () => {
  const text = "Write `![One](a.png)` or:\n```md\n![Two](b.png)\n```\n![Three](c.png)\n```\n![Four](d.png)";
  expect(replacePictures(text, ({ name }) => name)).toBe(text.replace("![Three](c.png)", "Three"));
});

it("reads back what it wrote, and can say it in words", () => {
  const text = `Look: ${showPicture("Page [2]", pictureAddress("t3", "4f2a"))}`;
  expect(text).toBe("Look: ![Page  2](/pictures/t3/4f2a)");
  expect(picturesInWords(text)).toBe("Look: (picture: Page  2)");
});
