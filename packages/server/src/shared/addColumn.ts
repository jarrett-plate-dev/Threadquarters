import type { DatabaseSync } from "node:sqlite";

/** Brings a table from an earlier version up to date. What is in it stays. */
export function addColumn(database: DatabaseSync, table: string, column: string, type: string): void {
  const columns = database.prepare(`SELECT name FROM pragma_table_info(?)`).all(table);
  if (!columns.some(({ name }) => name === column)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}
