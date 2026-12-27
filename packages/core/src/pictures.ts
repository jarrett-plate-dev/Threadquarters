/**
 * Pictures in what somebody says. They are Markdown, like the rest of the text, and point at a
 * door of the office itself: ![The new page](/pictures/t3/4f2a81…)
 */
export const PICTURES_PATH = "/pictures/";

export const pictureAddress = (source: string, id: string): string => `${PICTURES_PATH}${encodeURIComponent(source)}/${encodeURIComponent(id)}`;

/**
 * The address may have spaces and brackets in it, because agents write paths just as they are.
 * Code is matched first, so that a picture somebody only quotes stays as it is.
 */
const CODE_OR_PICTURE = /```[^]*?(?:```|$)|`[^`\n]+`|!\[([^\]\n]*)\]\((?:<([^>\n]+)>|((?:[^()\n]|\([^()\n]*\))+))\)/g;

export function replacePictures(text: string, replace: (picture: { name: string; address: string }, whole: string) => string): string {
  return text.replace(CODE_OR_PICTURE, (whole: string, name?: string, inBrackets?: string, bare?: string) => {
    const address = inBrackets ?? bare;
    return address === undefined ? whole : replace({ name: name!, address: address.trim() }, whole);
  });
}

export const showPicture = (name: string, address: string): string => `![${name.replace(/[[\]\n]/g, " ").trim()}](${address})`;

/** For places that only have room for words. */
export const picturesInWords = (text: string): string => replacePictures(text, ({ name }) => (name ? `(picture: ${name})` : "(picture)"));
