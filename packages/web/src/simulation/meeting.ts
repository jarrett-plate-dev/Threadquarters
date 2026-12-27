import { Gathering } from "./gathering.ts";
import { distanceToBlock, type Point } from "./geometry.ts";
import { MEETING_TABLE, type MeetingTable } from "./meetingTable.ts";
import type { Person } from "./person.ts";

/** Whoever walks further away than this has left the meeting, and so it is over. */
const STILL_THERE = 5;

/** Everybody you called to the big table. */
export class Meeting extends Gathering {
  #table: MeetingTable;

  constructor(table: MeetingTable) {
    super([...table.seats.map((spot) => ({ spot, seated: true, desk: null })), ...table.standing.map((spot) => ({ spot, seated: false, desk: null }))]);
    this.#table = table;
  }

  arrange(table: MeetingTable): void {
    this.#table = table;
    this.move([...table.seats, ...table.standing]);
  }

  call(people: Person[]): void {
    this.end();
    this.seat(people, this.places);
  }

  isTooFarFor(you: Point): boolean {
    return distanceToBlock({ ...this.#table.at, ...MEETING_TABLE }, you) > STILL_THERE;
  }
}
