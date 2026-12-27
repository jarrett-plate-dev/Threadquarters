import { HALVES, goodOf, type Agent, type AgentId, type Half, type Pay, type Placement, type Room, type ShopState, type WorkList } from "@office/core";
import { Arrivals } from "./arrivals.ts";
import { Blaze } from "./blaze.ts";
import { Computers, type LooseComputer } from "./computers.ts";
import { TABLE } from "./desk.ts";
import { Facilities, YOU, type Facility } from "./facilities.ts";
import { AT_DOORS, DOORS, ROOM, STATIONS, type StationId } from "./floorPlan.ts";
import { FightNight, type FightState } from "./fightNight.ts";
import type { Focus } from "./focus.ts";
import { floorOf, type Layout } from "./furniture.ts";
import { distance, distanceToBlock, facingFrom, type Point, type Spot } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import { Interior } from "./interior.ts";
import { LaunchPad } from "./launchPad.ts";
import { MEETING_TABLE } from "./meetingTable.ts";
import { Menagerie } from "./menagerie.ts";
import { Mischief } from "./mischief.ts";
import type { Person } from "./person.ts";
import type { Pet } from "./pets.ts";
import { PIECES, halfOfDesk } from "./pieces.ts";
import type { Pose } from "./pose.ts";
import { Shooting } from "./shooting.ts";
import { Staff } from "./staff.ts";
import type { TeamInRoom } from "./teamHalves.ts";
import type { Breach } from "./walls.ts";
import { You, type Steering } from "./you.ts";

const STATION_REACH = 1.1;
const DESK_REACH = 1.3;
const PERSON_REACH = 1.5;
const TABLE_REACH = 0.9;
/** Of the radio, the poster and the sign. */
const THING_REACH = 0.8;
const THINGS = { radio: "radio", "fight-poster": "fight", "for-sale": "shop" } as const;
const USE_REACH = 1.2;
const PET_REACH = 1.3;
const STROKES_FOR = 2.4;
/** The floor comes first, then the furniture on it. */
const FLOOR_SECONDS = 1.1;
const OVER_THEIR_HEAD = 2;
/** Everybody who gets up looks for their way. When you call them all, they do so one after another, or the picture stands still. */
const WAYS_PER_STEP = 3;
const WORTH_A_LOOK = 4;
const DOOR_REACH = 1.6;

/**
 * The life in the room, without a single pixel. Joins what makes it: the agents as people, you,
 * the furniture, and all the nonsense you can get up to. Tests run it by calling update().
 */
export class OfficeSimulation {
  readonly you: You;
  readonly #staff: Staff;
  readonly #interior = new Interior((what) => this.#refurnish(what));
  readonly #mischief: Mischief;
  readonly #shooting: Shooting;
  readonly #computers: Computers;
  readonly #blaze: Blaze;
  readonly #facilities: Facilities;
  readonly #menagerie: Menagerie;
  readonly #arrivals = new Arrivals();
  readonly #launchPad = new LaunchPad();
  readonly #random: () => number;
  #fight: FightNight | null = null;
  #happened: Happening[] = [];
  /** Null until somebody tells. */
  #teams: readonly TeamInRoom[] | null = null;
  /** The free desk you sit at, and where you stood before. */
  #sitting: { desk: number; from: Spot } | null = null;
  #hasStock = false;
  #waysLeft = WAYS_PER_STEP;
  /** Something new, for as long as it is worth a look. */
  #novelty: { at: Point; left: number } | null = null;

  /** `random` gives numbers from 0 up to 1, and `now` milliseconds. */
  constructor(random: () => number = Math.random, now: () => number = Date.now) {
    this.#random = random;
    this.you = new You(random);
    const findPath = (from: Point, to: Point) => this.#interior.findPath(from, to);
    this.#facilities = new Facilities(random);
    this.#openFacilities();
    this.#staff = new Staff(this.layout, { facilities: this.#facilities, findPath: (from, to) => (this.#waysLeft-- > 0 ? findPath(from, to) : null), random, now });
    const { you, people } = this;
    this.#menagerie = new Menagerie({
      see: () => ({ layout: this.layout, you, busy: this.#busyDesks() }),
      obstacles: () => this.#interior.obstacles,
      somewhere: (near) => this.#interior.somewhere(random, near),
      findPath, random,
    });
    const happen = (happening: Happening) => void this.#happened.push(happening);
    const desks = () => this.layout.desks;
    this.#mischief = new Mischief(this.you, this.people, happen);
    this.#shooting = new Shooting(this.you, this.people, this.#mischief.walls, happen);
    this.#computers = new Computers({ you, people, desks, walls: this.#mischief.walls, happen });
    this.#blaze = new Blaze({ you, desks, happen, random });
  }

  get people(): ReadonlyMap<AgentId, Person> {
    return this.#staff.people;
  }

  get layout(): Layout {
    return this.#interior.layout;
  }

  get breaches(): readonly Breach[] {
    return this.#mischief.walls.breaches;
  }

  /** Something to look at besides yourself. */
  get spectacle(): Point | null {
    return this.#mischief.spectacle ?? (this.#fight ? this.layout.ring.at : null);
  }

  /** Who works here, and on which side. The door of a side that nobody has is locked. */
  settle(teams: readonly TeamInRoom[]): void {
    this.#teams = teams;
    this.#staff.settle(teams);
  }

  sync(agents: ReadonlyMap<AgentId, Agent>, how: { atOnce: boolean }): void {
    this.#staff.sync(agents, how);
  }

  /** Who is looking something up, who is building and who is testing. Each of those has its own part of the room. */
  assign(work: WorkList): void {
    this.#staff.assign(work);
  }

  /** What you bought, and how far the rocket is. */
  stock(shop: Pick<ShopState, "owned" | "earned">): void {
    const { front } = this.layout;
    const pieces = this.#interior.own(shop.owned);
    const pets = this.#menagerie.own(shop.owned, this.#hasStock);
    const isLarger = this.layout.front > front;
    if (this.#hasStock) {
      this.#arrivals.expect(pieces, isLarger ? FLOOR_SECONDS : 0);
      const at = isLarger ? { x: 0, z: this.layout.front - 4 } : pieces[0] ? this.layout.spots.get(pieces[0])! : pets[0]?.position;
      if (at) this.#novelty = { at, left: WORTH_A_LOOK };
    }
    if (this.#launchPad.hear(shop)) this.#happened.push({ what: "liftoff", at: this.layout.spots.get("rocket")!, height: 0 });
    this.#hasStock = true;
  }

  /** Somebody earned something, or you did. */
  pay({ coins, agentId }: Pay): void {
    const earner = agentId === null ? this.you : this.people.get(agentId);
    if (earner) this.#happened.push({ what: "paid", at: earner.position, height: OVER_THEIR_HEAD, coins });
  }

  /** Where something is that you just bought. */
  get novelty(): Point | null {
    return this.#novelty?.at ?? null;
  }

  get pets(): readonly Pet[] {
    return this.#menagerie.pets;
  }

  get rocket(): LaunchPad["rocket"] {
    return this.#launchPad.rocket;
  }

  /** Above the floor, for a piece that is still on its way down. */
  heightOf(piece: string): number {
    return this.#arrivals.heightOf(piece);
  }

  /** What is being done at each of the places at a piece. Null where nobody is. */
  doingAt(piece: string): (Pose | null)[] {
    const doing: (Pose | null)[] = (PIECES[piece]?.uses ?? []).map(() => null);
    for (const [id, place] of this.#facilities.usersOf(piece)) doing[place.nth] = this.#poseAt(id, place);
    return doing;
  }

  /** Null when they are still on their way. */
  #poseAt(id: AgentId, place: Facility): Pose | null {
    if (id === YOU) return this.you.pose;
    const person = this.people.get(id);
    return person?.isSettled && person.seat === place ? person.pose : null;
  }

  /** The furniture and the walls as they are in the office's books. */
  arrange({ moved, holes }: Room): void {
    this.#mischief.walls.match(holes);
    this.#interior.arrange(moved);
  }

  update(seconds: number, steering: Steering): void {
    this.#waysLeft = WAYS_PER_STEP;
    this.you.update(seconds, steering, this.#interior);
    this.#interior.follow(this.you.position);
    if (this.isMeetingOn && this.#staff.meeting.isTooFarFor(this.you.position)) this.endMeeting();
    for (const person of this.#mischief.update(seconds)) this.#comeBackIn(person, "dizzy");
    for (const person of this.#shooting.update(seconds)) this.#comeBackIn(person, "reboot");
    this.#computers.update(seconds);
    this.#blaze.update(seconds);
    this.#staff.flee((desk) => this.#blaze.flames.has(desk));
    this.#goOnWithFight(seconds);
    this.#staff.update(seconds);
    this.#menagerie.update(seconds);
    this.#launchPad.update(seconds);
    for (const piece of this.#arrivals.update(seconds)) this.#happened.push({ what: "delivery", at: this.layout.spots.get(piece)!, height: 0.1 });
    if (!this.you.isSettled) this.#facilities.release(YOU);
    if (this.#novelty && (this.#novelty.left -= seconds) <= 0) this.#novelty = null;
    // Somebody else needs it. What you were typing stays on your screen.
    if (this.#sitting && !this.isFree(this.#sitting.desk)) this.#getUp();
  }

  /** What happened since you last asked. */
  takeHappenings(): Happening[] {
    const happened = this.#happened;
    this.#happened = [];
    return happened;
  }

  /** What you hold, and whether it could stay where it is now. */
  get carrying(): Interior["carrying"] {
    return this.#interior.carrying;
  }

  /** The name of what you could pick up from where you stand. */
  pieceWithinReach(): string | null {
    return this.#canMoveThings ? this.#interior.pieceWithin(this.you.position) : null;
  }

  pickUp(): void {
    if (this.#canMoveThings && this.#interior.pickUp(this.you.position)) this.#happened.push({ what: "lifted", at: this.you.position, height: 0 });
  }

  turn(): void {
    this.#interior.turn(this.you.position);
  }

  /** Tells what stands where now. Null when it can't stay there: then you still hold it. */
  putDown(): { piece: string; to: Placement } | null {
    const done = this.#interior.putDown();
    if (done) this.#happened.push({ what: "put-down", at: done.to, height: 0 });
    return done;
  }

  /** It goes back to where you took it from. */
  letGo(): void {
    this.#interior.letGo();
  }

  /** Whether a kick would hit somebody. */
  targetWithinReach(): boolean {
    return this.#hasHandsFree && this.#mischief.hasTarget();
  }

  kick(): void {
    if (this.#hasHandsFree) this.#mischief.kick();
  }

  /** Your revolver, out or away again. */
  draw(): void {
    if (this.you.isArmed ? !this.you.isBusy : this.#hasHandsFree) this.#shooting.draw();
  }

  /** Whether a shot would hit somebody. */
  targetInSight(): boolean {
    return this.you.isArmed && !this.you.isBusy && this.#shooting.hasTarget();
  }

  fire(): void {
    if (this.you.isArmed && !this.you.isBusy) this.#shooting.fire();
  }

  /** Something you could do yourself, or a pet that would like you to. Its name, and what you would do. */
  usableWithinReach(): { name: string; how: "use" | "stroke" | "get up" } | null {
    const yours = this.#facilities.placeOf(YOU);
    if (yours) return { name: PIECES[yours.piece]!.name, how: "get up" };
    if (!this.#canUseThings) return null;
    const place = this.#facilities.near(this.you.position, USE_REACH);
    if (place) return { name: PIECES[place.piece]!.name, how: "use" };
    const pet = this.#menagerie.near(this.you.position, PET_REACH);
    return pet && { name: goodOf(pet.id).name.toLowerCase(), how: "stroke" };
  }

  /** Until you walk off, or do this again. */
  use(): void {
    const { position } = this.you;
    if (this.#facilities.placeOf(YOU)) return this.you.standAt({ ...position, facing: this.you.facing });
    if (!this.#canUseThings) return;
    // The dog is always close by, so it can't come first.
    const place = this.#facilities.near(position, USE_REACH);
    if (place) {
      this.#facilities.take(YOU, place);
      this.you.settleAt(place);
      return;
    }
    const pet = this.#menagerie.near(position, PET_REACH);
    if (!pet) return;
    this.#menagerie.stroke(pet);
    this.you.settleAt({ spot: { ...position, facing: facingFrom(position, pet.position) }, poses: ["stroke"] }, STROKES_FOR);
    this.#happened.push({ what: "stroked", at: pet.position, height: pet.height + 0.5, pet: pet.id });
  }

  brokenWithinReach(): "wall" | "window" | null {
    return this.#hasHandsFree ? this.#mischief.brokenWithin() : null;
  }

  repair(): void {
    if (this.#hasHandsFree) this.#mischief.repair();
  }

  /** Those that aren't on their desk. */
  get looseComputers(): LooseComputer[] {
    return this.#computers.loose;
  }

  hasComputer(desk: number): boolean {
    return !this.#computers.isAway(desk);
  }

  /** Whether there is a computer you could grab. */
  computerWithinReach(): boolean {
    return this.#hasHandsFree && this.#computers.withinReach() !== null;
  }

  grabComputer(): void {
    const desk = this.#hasHandsFree ? this.#computers.grab() : null;
    if (desk !== null) this.#staff.protest(desk);
  }

  throwComputer(): void {
    this.#computers.throw();
  }

  putComputerBack(): void {
    this.#computers.putBack();
  }

  /** Which desks burn, and how high, from 0 to 1. */
  get flames(): Blaze["flames"] {
    return this.#blaze.flames;
  }

  /** The sprinklers are on. */
  get isRaining(): boolean {
    return this.#blaze.isRaining;
  }

  /** The desk beside you, if you could do something about that. */
  deskWithinReach(): "burning" | "whole" | null {
    return this.#hasHandsFree ? this.#blaze.withinReach() : null;
  }

  lightDesk(): void {
    if (this.#hasHandsFree) this.#blaze.light();
  }

  putOutFire(): void {
    if (this.#hasHandsFree) this.#blaze.putOut();
  }

  /** The fight that is on. */
  get fight(): FightState | null {
    return this.#fight?.state ?? null;
  }

  isAtTheRing(id: AgentId): boolean {
    return this.#staff.isAtTheRing(id);
  }

  /** The ring stands where the meeting table was. */
  get isRingDown(): boolean {
    return this.#fight?.isRingDown ?? false;
  }

  /** Two agents settle something in the ring while everybody watches, you from the front row. False when that can't be. */
  startFight(red: AgentId, blue: AgentId): boolean {
    if (this.#fight || !this.#staff.callFight(red, blue)) return false;
    this.#dropEverything();
    this.#interior.putUpRing(true);
    this.you.standAt(this.layout.ring.yours);
    this.#fight = new FightNight([red, blue], { people: this.people, ring: () => this.layout.ring, happen: (happening) => void this.#happened.push(happening), random: this.#random });
    return true;
  }

  bringToCabinet(id: AgentId): void {
    this.#staff.bringToCabinet(id);
  }

  /** Everything goes back to where you took it from, and your revolver in its holster. */
  emptyHands(): void {
    this.letGo();
    this.putComputerBack();
    if (this.you.isArmed) this.#shooting.draw();
  }

  /** Your body goes where your attention is: to the head of the table, or to a chair at a free desk and off it again. Whoever you talk to stays. */
  attendTo(focus: Focus): void {
    this.#staff.listenTo(focus.on === "talk" ? focus.leadId : null);
    if (this.#sitting && !(focus.on === "free-desk" && focus.desk === this.#sitting.desk)) this.#getUp();
    if (this.#fight) return;
    if (focus.on === "meeting") {
      this.#dropEverything();
      this.you.sitAt(this.layout.meetingTable.head);
    } else if (focus.on === "free-desk" && !this.#sitting && this.isFree(focus.desk)) {
      this.#dropEverything();
      const { position, facing } = this.you;
      this.#sitting = { desk: focus.desk, from: { ...position, facing } };
      this.#sitAtDesk(focus.desk);
    }
  }

  /** Nobody uses its computer, and nobody has that side of the room yet. From there you can let a team in. */
  isFree(desk: number): boolean {
    const isInUse = () => [...this.people.values()].some(({ place, leaving }) => place.desk === desk && !leaving);
    return !this.#fight && !this.#isTaken(halfOfDesk(desk)) && this.hasComputer(desk) && !this.flames.has(desk) && !isInUse();
  }

  /** The free desk whose computer you are using. */
  get yourDesk(): number | null {
    return this.#sitting?.desk ?? null;
  }

  get isMeetingOn(): boolean {
    return this.#staff.meeting.isOn;
  }

  /** Everybody comes to the table, or one team does. It lasts until you end it or walk away. */
  callMeeting(source: string | null): void {
    if (!this.#fight) this.#staff.callMeeting(source);
  }

  endMeeting(): void {
    this.#staff.endMeeting();
  }

  /** Whoever you called and is still here. Some may be on their way to the table. */
  get guests(): AgentId[] {
    return this.#staff.meeting.guests;
  }

  /** Has somebody tell you something from their place at the table. False while they aren't there. */
  letReport(id: AgentId): boolean {
    return this.people.get(id)?.report() ?? false;
  }

  /** Leads whose note is in their hand and not on the board yet. */
  notesOnTheWay(): AgentId[] {
    return [...this.people.values()].filter(({ deliveries }) => deliveries.has("note")).map(({ agent }) => agent.id);
  }

  isFilingAt(spot: Spot): boolean {
    return [...this.people.values()].some(({ pose, deliveries }) => pose === "file" && deliveries.get("paper") === spot);
  }

  /** What you could turn to from where you stand. */
  withinReach(): Focus | null {
    if (this.carrying || this.you.isLoaded) return null;
    const { position } = this.you;
    for (const id of Object.keys(STATIONS) as StationId[]) {
      if (distance(position, STATIONS[id]) < STATION_REACH) return { on: id };
    }
    const half = HALVES.find((half) => !this.#isTaken(half) && distance(position, AT_DOORS[half]) < STATION_REACH);
    if (half) return { on: "connect", half };
    for (const [piece, on] of Object.entries(THINGS)) {
      if (floorOf(piece, this.layout.spots.get(piece)!).some((block) => distanceToBlock(block, position) < THING_REACH)) return { on };
    }
    const leadId = this.#nearestLead();
    if (leadId !== null) return { on: "talk", leadId };
    if (!this.#fight && distanceToBlock({ ...this.layout.meetingTable.at, ...MEETING_TABLE }, position) < TABLE_REACH) return { on: "meeting" };
    const desk = this.#nearestFreeDesk();
    return desk === null ? null : { on: "free-desk", desk, half: halfOfDesk(desk) };
  }

  isDoorOpen(half: Half): boolean {
    const doorway = { x: DOORS[half].x, z: ROOM.minZ };
    const isNear = (position: Point) => distance(position, doorway) < DOOR_REACH;
    return this.#isTaken(half) && (isNear(this.you.position) || [...this.people.values()].some(({ position }) => isNear(position)));
  }

  /** Whether there is a team on that side of the room. Until you know who works here, there may well be. */
  #isTaken(half: Half): boolean {
    return this.#teams === null || this.#teams.some((team) => team.half === half);
  }

  #dropEverything(): void {
    this.you.breakOff();
    this.#facilities.release(YOU);
    this.emptyHands();
  }

  #sitAtDesk(desk: number): void {
    this.you.sitAt(this.layout.desks[desk]!.leadSeat, "type");
  }

  /** Back to where you stood, so whoever comes in can have the chair. */
  #getUp(): void {
    this.you.standAt(this.#sitting!.from);
    this.#sitting = null;
  }

  get #hasHandsFree(): boolean {
    return !this.carrying && !this.you.isLoaded && !this.you.isBusy && !this.you.isArmed;
  }

  get #canUseThings(): boolean {
    return this.#hasHandsFree && !this.you.isSettled && !this.#fight;
  }

  /** Not while people sit or stand around it, or you lie on it yourself. */
  get #canMoveThings(): boolean {
    return this.#hasHandsFree && !this.you.isSettled && !this.isMeetingOn && !this.#fight;
  }

  #goOnWithFight(seconds: number): void {
    if (!this.#fight) return;
    if (this.#fight.update(seconds)) return this.#staff.cheer(this.#fight.isCheering);
    this.#fight = null;
    this.#interior.putUpRing(false);
    this.#staff.endFight();
  }

  #comeBackIn(person: Person, feeling: "dizzy" | "reboot"): void {
    this.#staff.comeBackIn(person, feeling);
    if (!person.leaving) this.#happened.push({ what: feeling === "dizzy" ? "back" : "reboot", at: person.position, height: 0 });
  }

  #refurnish(what: "furniture" | "carried piece"): void {
    this.#mischief.walls.front = this.layout.front;
    this.#openFacilities();
    this.#staff.arrange(this.layout);
    if (what === "furniture") {
      this.#staff.lookAround();
      this.#menagerie.lookAround();
    }
    if (this.#sitting) this.#sitAtDesk(this.#sitting.desk);
    const yours = this.#facilities.placeOf(YOU);
    if (yours && distance(yours.spot, this.you.position) > 0) this.you.settleAt(yours);
    this.you.holding = this.carrying?.at ?? null;
  }

  #openFacilities(): void {
    this.#facilities.arrange(this.layout.uses, (use) => this.#interior.canGoTo(use));
  }

  #busyDesks(): number[] {
    const seats = [...this.people.values()].filter(({ seat, isSettled }) => isSettled && seat.desk !== null).map(({ seat }) => seat.desk);
    return this.layout.desks.map((_, desk) => seats.filter((seat) => seat === desk).length);
  }

  #nearestLead(): AgentId | null {
    const [nearest] = [...this.people.values()]
      .filter(({ agent, leaving, mishap }) => agent.leadId === null && !leaving && !mishap)
      .map((person) => ({ leadId: person.agent.id, away: this.#distanceTo(person) }))
      .sort((a, b) => a.away - b.away);
    return nearest && nearest.away <= 0 ? nearest.leadId : null;
  }

  /** Zero or less when you are close enough to the person or to their desk, also when they are somewhere else. */
  #distanceTo({ position, place }: Person): number {
    const toPerson = distance(this.you.position, position) - PERSON_REACH;
    return place.desk === null ? toPerson : Math.min(toPerson, this.#distanceToDesk(place.desk));
  }

  #nearestFreeDesk(): number | null {
    const [nearest] = this.layout.desks
      .map((_, desk) => ({ desk, away: this.#distanceToDesk(desk) }))
      .filter(({ desk, away }) => away <= 0 && this.isFree(desk))
      .sort((a, b) => a.away - b.away);
    return nearest?.desk ?? null;
  }

  /** Zero or less when you are close enough to use it. */
  #distanceToDesk(desk: number): number {
    return distanceToBlock({ ...this.layout.desks[desk]!.at, ...TABLE }, this.you.position) - DESK_REACH;
  }
}
