import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

/** The people aren't part of the code, so a fresh copy has none until somebody puts them in. */
export class MissingModelError extends Error {}

/** The people are there, but from before the code learned something new. */
export class OutdatedModelError extends Error {}

/** The furniture comes with the page. The people have a folder of their own, see server/src/config.ts. */
export async function loadModel(address: "/models/furniture.glb" | `/people/${string}.glb`): Promise<GLTF> {
  const response = await fetch(address);
  // The dev server answers with the page itself for a file it doesn't have.
  if (!response.ok || response.headers.get("content-type")?.startsWith("text/html")) throw new MissingModelError(`There is no ${address}.`);
  return new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
}
