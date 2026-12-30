import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

/** Somebody brought people of their own, and not all of them are there. */
export class MissingModelError extends Error {}

/** They are all there, but from before the code learned something new. */
export class OutdatedModelError extends Error {}

/** Which people the office has depends on the server, see peopleDir in its config.ts. */
export async function loadModel(address: "/models/furniture.glb" | `/people/${string}.glb`): Promise<GLTF> {
  const response = await fetch(address);
  // The dev server answers with the page itself for a file it doesn't have.
  if (!response.ok || response.headers.get("content-type")?.startsWith("text/html")) throw new MissingModelError(`There is no ${address}.`);
  return new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
}
