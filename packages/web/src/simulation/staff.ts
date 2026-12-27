import type { Agent, AgentId, WorkList } from "@office/core";
import { Audience } from "./audience.ts";
import { Breaks, type Break } from "./breaks.ts";
import type { Facilities } from "./facilities.ts";
import { CORRIDORS, FILING_SPOTS, NORTH, POSTING_SPOTS } from "./floorPlan.ts";
import type { Layout } from "./furniture.ts";
import { distance, facingFrom, type Point, type Spot } from "./geometry.ts";
import { Meeting } from "./meeting.ts";
import { Person, goHome, perform, walkTo, type Delivery, type Errand, type Surroundings } from "./person.ts";
import { Seating, type Place } from "./seating.ts";
import { TeamHalves, type TeamInRoom } from "./teamHalves.ts";

const DELIVERY_SPOTS: Record<Delivery, Spot[]> = { note: POSTING_SPOTS, paper: FILING_SPOTS };

/** From where they belong to here, they are there. */
const ON_THE_SPOT = 0.05;

interface Around extends Surroundings {
  facilities: Facilities;
  /** In milliseconds, as on the clock of the office. */
  now: () => number;
}

/** The agents as people: they come in, sit down, work where their work is, change places there, take a break, walk to the board, sit in your meeting, watch your fights and leave. */
export class Staff {
  readonly #people = new Map<AgentId, Person>();
  readonly #halves = new TeamHalves();
  readonly #seating: Seating;
  readonly #meeting: Meeting;
  readonly #audience: Audience;
  readonly #facilities: Facilities;
  readonly #breaks: Breaks;
  readonly #surroundings: Surroundings;
  #layout: Layout;
  #work: WorkList = {};
  /** Whoever you are talking to. */
  #listener: AgentId | null = null;
  #delivered = 0;

  constructor(layout: Layout, { facilities, now, ...surroundings }: Around) {
    this.#layout = layout;
    this.#seating = new Seating(layout, this.#halves);
    this.#meeting = new Meeting(layout.meetingTable);
    this.#audience = new Audience(layout.ring);
    this.#facilities = facilities;
    this.#breaks = new Breaks(surroundings.random, now);
    this.#surroundings = surroundings;
  }

  get people(): ReadonlyMap<AgentId, Person> {
    return this.#people;
  }

  /** Which teams there are, and on which side. Do this before anybody of theirs comes in. */
  settle(teams: readonly TeamInRoom[]): void {
    this.#halves.settle(teams);
    for (const person of this.#people.values()) person.isAsleep = !this.#halves.isAwake(person.agent.source);
    this.#seatEverybody();
  }

  /** Whoever looks something up goes to the library, whoever builds to the workshop, and whoever tests to the lab. */
  assign(work: WorkList): void {
    this.#work = work;
    this.#seatEverybody();
  }

  /** You talk to somebody, so they don't walk off. */
  listenTo(id: AgentId | null): void {
    this.#listener = id;
  }

  /**
   * Makes the room match the list. With `atOnce` everybody is simply where they belong, for when
   * you walk in; otherwise changes play out in front of you.
   */
  sync(agents: ReadonlyMap<AgentId, Agent>, { atOnce }: { atOnce: boolean }): void {
    for (const person of this.#people.values()) {
      if (agents.has(person.agent.id)) continue;
      if (atOnce) this.#remove(person);
      else if (!person.leaving) this.#leave(person);
    }
    // Leads first, because helpers sit where their lead sits.
    const leadsFirst = [...agents.values()].sort(
      (a, b) => Number(a.leadId !== null) - Number(b.leadId !== null) || a.createdAt.localeCompare(b.createdAt),
    );
    for (const agent of leadsFirst) {
      const person = this.#people.get(agent.id);
      if (!person || atOnce) this.#enter(agent, atOnce);
      else this.#hearNews(person, agent);
    }
  }

  /** Everybody's place moves along with the furniture. */
  arrange(layout: Layout): void {
    this.#layout = layout;
    this.#seating.arrange(layout);
    this.#meeting.arrange(layout.meetingTable);
    this.#audience.arrange(layout.ring);
  }

  /** The way somebody had in mind may be blocked now. */
  lookAround(): void {
    for (const person of this.#people.values()) person.lookAround();
  }

  update(seconds: number): void {
    for (const person of this.#people.values()) {
      person.isListening = person.agent.id === this.#listener;
      const wish = this.#couldTakeABreak(person) ? this.#breaks.next(person.agent, seconds) : null;
      if (wish) this.#takeABreak(person, wish);
      else if (this.#isAtWork(person) && this.#breaks.wantsAnotherPlace(person.agent.id, seconds)) this.#changePlaces(person);
      person.update(seconds);
    }
  }

  /** The agent has something for the filing cabinet and brings it there. */
  bringToCabinet(id: AgentId): void {
    const person = this.#people.get(id);
    if (person && !person.leaving) this.#deliver(person, "paper");
  }

  get meeting(): Pick<Meeting, "isOn" | "guests" | "isTooFarFor"> {
    return this.#meeting;
  }

  /** All leads, or those of one team. Whoever sleeps stays where they are, and helpers go on working. */
  callMeeting(source: string | null): void {
    this.#meeting.call(this.#leadsWho(({ agent }) => source === null || agent.source === source));
    this.#seatEverybody();
  }

  endMeeting(): void {
    if (!this.#meeting.isOn) return;
    this.#meeting.end();
    this.#seatEverybody();
  }

  /** These two go to the ring, and every other lead comes to watch. False when one of them isn't there to be asked. */
  callFight(red: AgentId, blue: AgentId): boolean {
    const [one, other] = [red, blue].map((id) => this.#people.get(id));
    if (!one || !other || one === other || one.leaving || other.leaving) return false;
    this.#meeting.end();
    this.#audience.call([one, other], this.#leadsWho((person) => person !== one && person !== other));
    this.#seatEverybody();
    return true;
  }

  /** In it, around it, or on their way there. */
  isAtTheRing(id: AgentId): boolean {
    return this.#audience.placeOf(id) !== null;
  }

  cheer(isCheering: boolean): void {
    this.#audience.cheer(isCheering);
  }

  endFight(): void {
    this.#audience.end();
    this.#audience.cheer(false);
    this.#seatEverybody();
  }

  /** What somebody thinks of what you are doing to their desk. */
  protest(desk: number): void {
    for (const person of this.#people.values()) if (person.place.desk === desk && person.agent.leadId === null) person.protest();
  }

  /** Whoever sits at a burning desk runs around until it is out. */
  flee(isBurning: (desk: number) => boolean): void {
    for (const person of this.#people.values()) {
      const { place, seat, leaving, mishap, isAsleep, isPanicking } = person;
      const hasToRun = place.desk !== null && isBurning(place.desk) && seat === place && !leaving && !mishap && !isAsleep;
      if (hasToRun && !isPanicking) person.send(...this.#panic());
      else if (!hasToRun && isPanicking) this.#goRound(person);
    }
  }

  /** Back from whatever you did to them, and here is how they feel about it. They pick up what they were doing after that. */
  comeBackIn(person: Person, feeling: "dizzy" | "reboot"): void {
    // On their way out anyway.
    if (person.leaving) return this.#remove(person);
    person.land();
    this.#goRound(person, ...(person.place.seated ? [perform(feeling)] : []));
  }

  #leadsWho(are: (person: Person) => boolean): Person[] {
    return [...this.#people.values()].filter((person) => person.agent.leadId === null && !person.leaving && !person.isAsleep && are(person));
  }

  /** To the table or to the ring. */
  #calledTo({ agent: { id } }: Person): Place | null {
    return this.#meeting.placeOf(id) ?? this.#audience.placeOf(id);
  }

  /** Where the work is that they do. With every bench taken, their own desk will do. */
  #workplaceOf({ agent: { id, state }, isAsleep }: Person): Place | null {
    const kind = state === "working" && !isAsleep ? this.#work[id] : undefined;
    if (kind) return this.#facilities.workAt(id, kind);
    this.#facilities.release(id);
    return null;
  }

  #visitOf(person: Person): Place | null {
    return this.#calledTo(person) ?? this.#workplaceOf(person);
  }

  #seatEverybody(): void {
    for (const person of this.#people.values()) this.#seat(person);
  }

  /** To the meeting, to the ring, to their work or back to their own place, if that is somewhere else than before. They finish their break first, unless you call. */
  #seat(person: Person): void {
    if (person.leaving || (person.pastime && !this.#calledTo(person))) return;
    const visiting = this.#visitOf(person);
    if (visiting === person.visiting && !person.pastime) return;
    person.visiting = visiting;
    if (!person.mishap) this.#goRound(person);
  }

  #couldTakeABreak(person: Person): boolean {
    const { agent, leaving, isAsleep, isListening, isSettled, pastime } = person;
    return agent.leadId === null && isSettled && !leaving && !isAsleep && !isListening && !pastime && !this.#calledTo(person);
  }

  #takeABreak(person: Person, { purposes, seconds }: Break): void {
    const { id } = person.agent;
    const place = this.#facilities.offer(purposes, this.#breaks.lastOf(id));
    if (!place) return;
    // Somebody else can have their bench meanwhile.
    this.#facilities.take(id, place);
    this.#breaks.remember(id, place.piece);
    person.visiting = null;
    person.pastime = { place, piece: place.piece, left: seconds, over: () => this.#goRound(person) };
    person.sendHome();
  }

  /** In the library, the workshop or the lab, that is, helpers as well. */
  #isAtWork({ agent: { id }, visiting, isSettled, isListening }: Person): boolean {
    return visiting !== null && visiting === this.#facilities.placeOf(id) && isSettled && !isListening;
  }

  /** From the bench to the saw, or from one bookcase to the next. With no other one free they stay where they are. */
  #changePlaces(person: Person): void {
    const { id } = person.agent;
    const now = this.#facilities.placeOf(id);
    const next = now && this.#facilities.offer([now.for], now.piece);
    if (!next) return;
    this.#facilities.take(id, next);
    this.#goRound(person);
  }

  #endBreak(person: Person): void {
    if (!person.pastime) return;
    person.pastime = null;
    this.#facilities.release(person.agent.id);
  }

  #enter(agent: Agent, atOnce: boolean): void {
    const person = new Person(agent, this.#seating.placeFor(agent), this.#corridorOf(agent), this.#surroundings);
    person.isAsleep = !this.#halves.isAwake(agent.source);
    person.visiting = this.#visitOf(person);
    this.#people.set(agent.id, person);
    if (atOnce) person.standAt(person.seat.spot);
    else person.sendHome();
  }

  #hearNews(person: Person, after: Agent): void {
    const before = person.agent;
    person.agent = after;
    if (person.leaving) return this.#comeBack(person);
    if (after.state === before.state) return;
    if (after.leadId !== null) this.#seat(person);
    else if (after.state === "working") this.#takeBackNote(person);
    else if (after.state === "failed" && person.isSeated) this.#deliver(person, "note", perform("yell"));
    else this.#deliver(person, "note");
  }

  #deliver(person: Person, delivery: Delivery, ...first: Errand[]): void {
    const spots = DELIVERY_SPOTS[delivery];
    if (!person.deliveries.has(delivery)) person.deliveries.set(delivery, spots[this.#delivered++ % spots.length]!);
    this.#goRound(person, ...first);
  }

  /** Back to work before the note was up: there is nothing to tell any more. */
  #takeBackNote(person: Person): void {
    person.deliveries.delete("note");
    if (!person.mishap) this.#goRound(person);
  }

  /** To the board, to the cabinet, and to where they belong. */
  #goRound(person: Person, ...first: Errand[]): void {
    this.#endBreak(person);
    person.visiting = this.#visitOf(person);
    const { deliveries } = person;
    // No need to get up for nothing.
    if (first.length === 0 && deliveries.size === 0 && distance(person.position, person.seat.spot) < ON_THE_SPOT) return person.send();
    const note = deliveries.get("note");
    const paper = deliveries.get("paper");
    person.send(
      ...first,
      ...(note ? [walkTo(note), perform("post", () => void deliveries.delete("note"))] : []),
      ...(paper ? [walkTo(paper), perform("file", () => void deliveries.delete("paper"))] : []),
      // Nobody wants to miss the first punch.
      goHome(this.isAtTheRing(person.agent.id) ? "run" : "walk"),
    );
  }

  /** From one place to the next, all of them somewhere you can get to. */
  #panic(): Errand[] {
    const { desks, loungeStanding } = this.#layout;
    const places = [...desks.flatMap(({ standing }) => standing), ...loungeStanding, ...POSTING_SPOTS];
    return [0, 1, 2].map(() => walkTo(places[Math.floor(this.#surroundings.random() * places.length)]!, undefined, "panic"));
  }

  #leave(person: Person): void {
    person.leaving = true;
    person.pastime = null;
    person.deliveries.clear();
    const report = this.#reportToLead(person);
    // A lead who goes frees the desk. Its helpers were sent away in the same breath.
    this.#release(person);
    person.send(...report, walkTo({ ...this.#corridorOf(person.agent), facing: NORTH }, () => this.#remove(person)));
  }

  /** A helper says it is done before walking out. */
  #reportToLead(helper: Person): Errand[] {
    const lead = helper.agent.leadId === null ? undefined : this.#people.get(helper.agent.leadId);
    if (!lead || lead.leaving) return [];
    // Somebody who just flew out of the window will be back on their own chair.
    const { desk, spot: at } = lead.mishap ? lead.place : lead.seat;
    const spot: Spot = desk === null ? besides(lead.mishap ? at : lead.position) : this.#layout.desks[desk]!.reporting;
    return [walkTo(spot), perform("talk")];
  }

  /** Called back on the way out. The old place may be gone, so it is a fresh start from here. */
  #comeBack(person: Person): void {
    const { position, facing, agent } = person;
    const from = person.mishap ? this.#corridorOf(agent) : { ...position, facing };
    const back = new Person(agent, this.#seating.placeFor(agent), from, this.#surroundings);
    back.isAsleep = person.isAsleep;
    back.visiting = this.#visitOf(back);
    this.#people.set(agent.id, back);
    back.sendHome();
  }

  #remove(person: Person): void {
    this.#release(person);
    this.#people.delete(person.agent.id);
  }

  #release({ agent }: Person): void {
    this.#seating.release(agent.id);
    this.#meeting.release(agent.id);
    this.#audience.release(agent.id);
    this.#facilities.release(agent.id);
    this.#breaks.forget(agent.id);
  }

  #corridorOf({ source }: Agent): Spot {
    return CORRIDORS[this.#halves.halfOf(source)];
  }
}

function besides(point: Point): Spot {
  const spot = { x: point.x - 0.8, z: point.z + 0.5 };
  return { ...spot, facing: facingFrom(spot, point) };
}
