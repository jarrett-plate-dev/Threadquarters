import type { Half, Hole, Placement, Room } from "@office/core";
import type { DatabaseSync } from "node:sqlite";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS moved_piece (
    piece TEXT PRIMARY KEY,
    x REAL NOT NULL,
    z REAL NOT NULL,
    facing REAL NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS hole (
    id TEXT PRIMARY KEY,
    wall TEXT NOT NULL,
    along REAL NOT NULL,
    shape TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS team_half (source TEXT PRIMARY KEY, half TEXT NOT NULL) STRICT;
`;

export class RoomStore {
  readonly #database: DatabaseSync;

  constructor(database: DatabaseSync) {
    database.exec(SCHEMA);
    this.#database = database;
  }

  room(): Room {
    const pieces = this.#database.prepare(`SELECT piece, x, z, facing FROM moved_piece`).all() as unknown as ({ piece: string } & Placement)[];
    const holes = this.#database.prepare(`SELECT id, wall, along, shape FROM hole ORDER BY rowid`).all() as unknown as Hole[];
    return {
      moved: Object.fromEntries(pieces.map(({ piece, x, z, facing }) => [piece, { x, z, facing }])),
      holes: holes.map((hole) => ({ ...hole })),
    };
  }

  place(piece: string, { x, z, facing }: Placement): void {
    this.#database.prepare(`INSERT OR REPLACE INTO moved_piece (piece, x, z, facing) VALUES (?, ?, ?, ?)`).run(piece, x, z, facing);
  }

  forgetFurniture(): void {
    this.#database.exec(`DELETE FROM moved_piece`);
  }

  addHole({ id, wall, along, shape }: Hole): void {
    this.#database.prepare(`INSERT INTO hole (id, wall, along, shape) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET shape = excluded.shape`).run(id, wall, along, shape);
  }

  removeHole(id: string): void {
    this.#database.prepare(`DELETE FROM hole WHERE id = ?`).run(id);
  }

  removeAllHoles(): void {
    this.#database.exec(`DELETE FROM hole`);
  }

  /** By team. Who came first is first. */
  halves(): Map<string, Half> {
    const rows = this.#database.prepare(`SELECT source, half FROM team_half ORDER BY rowid`).all() as unknown as { source: string; half: Half }[];
    return new Map(rows.map(({ source, half }) => [source, half]));
  }

  giveHalf(source: string, half: Half): void {
    this.#database.prepare(`INSERT INTO team_half (source, half) VALUES (?, ?) ON CONFLICT DO UPDATE SET half = excluded.half`).run(source, half);
  }
}
