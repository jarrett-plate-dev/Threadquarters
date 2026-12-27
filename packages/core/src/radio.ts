/** A radio station on the internet. */
export interface Station {
  id: string;
  name: string;
  /** What it plays and where it is from: "jazz, blues · Switzerland". */
  about: string;
  /** Where its sound comes from. */
  stream: string;
}
