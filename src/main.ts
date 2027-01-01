import * as THREE from "three";
import { tilesWithin, toGround } from "./grid/hex";
import { createStage } from "./kit/stage.js";

// Only a sign of life for now: a few empty tiles in the sea. The real island comes from a world and a seed.
const TILE_SIZE = 2;
const TILE_HEIGHT = 0.6;

const stage = createStage({ sky: "#5fb3c9" });
const tiles = tilesWithin({ q: 0, r: 0 }, 1);
const island = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(TILE_SIZE * 0.97, TILE_SIZE * 0.97, TILE_HEIGHT, 6),
  new THREE.MeshStandardMaterial({ color: "#8dbb5a", flatShading: true }),
  tiles.length,
);
const place = new THREE.Matrix4();
tiles.forEach((tile, index) => {
  const { x, z } = toGround(tile, TILE_SIZE);
  island.setMatrixAt(index, place.makeTranslation(x, -TILE_HEIGHT / 2, z));
});
island.receiveShadow = true;
stage.scene.add(island);

stage.camera.position.set(0, 20, 15);
stage.camera.lookAt(0, 0, 0);
stage.start();
