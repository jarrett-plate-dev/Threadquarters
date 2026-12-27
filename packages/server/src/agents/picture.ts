/** A picture somebody showed in a conversation. */
export interface Picture {
  type: string;
  bytes: Uint8Array;
}

/** Looks at what is in it, because a name says nothing about that. Null when it isn't a picture a browser can show without running anything. */
export function asPicture(bytes: Uint8Array): Picture | null {
  const beginning = Buffer.from(bytes.subarray(0, 12)).toString("latin1");
  const type = typeOf(beginning);
  return type === null ? null : { type, bytes };
}

function typeOf(beginning: string): string | null {
  if (beginning.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (beginning.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (beginning.startsWith("GIF8")) return "image/gif";
  if (beginning.startsWith("RIFF") && beginning.endsWith("WEBP")) return "image/webp";
  if (beginning.endsWith("ftypavif")) return "image/avif";
  return null;
}
