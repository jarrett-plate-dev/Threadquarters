import { Mesh, type Object3D } from "three";
import { loadModel } from "../shared/models.ts";

export type FurnitureShop = (model: string) => Object3D;

/** Every piece in furniture.glb, by name. Asking twice gives two. */
export async function openFurnitureShop(): Promise<FurnitureShop> {
  const { scene } = await loadModel("/models/furniture.glb");
  scene.traverse((part) => {
    if (part instanceof Mesh) part.castShadow = part.receiveShadow = true;
  });
  return (model) => {
    const piece = scene.getObjectByName(model);
    if (!piece) throw new Error(`furniture.glb has no "${model}".`);
    const copy = piece.clone();
    copy.position.set(0, 0, 0);
    return copy;
  };
}
