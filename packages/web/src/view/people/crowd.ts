import { Group, type Object3D } from "three";
import { partOf, picturesInWords, type AgentId, type Conversation, type DeskTalk, type WorkList } from "@office/core";
import { distance, type Point } from "../../simulation/geometry.ts";
import type { OfficeSimulation } from "../../simulation/officeSimulation.ts";
import { toolFor, type Person } from "../../simulation/person.ts";
import type { Pose } from "../../simulation/pose.ts";
import type { You } from "../../simulation/you.ts";
import type { TeamMarks } from "../../shared/teamLook.ts";
import { STATE_COLORS } from "../../shared/stateColors.ts";
import { NameTag } from "../labels/nameTag.ts";
import { approach } from "../shared/easing.ts";
import { clickableBody } from "../shared/focusable.ts";
import { exclaimedBy } from "./exclamations.ts";
import { Figure } from "./figure.ts";
import type { InHand } from "./handful.ts";
import { mutteredBy } from "./mutterings.ts";
import type { Wardrobe } from "./wardrobe.ts";

/** Of somebody still talking you see the end, so you can follow along. */
const MOST_WORDS = 130;
/** Closer to your eyes than this, somebody walking by would fill the whole view. */
const ARMS_LENGTH = 1.5;
const TAG_ABOVE_SEATED = 1.68;
const TAG_ABOVE_STANDING = 2.02;
/** Above whatever they lie on. */
const TAG_ABOVE: Partial<Record<Pose, number>> = { lie: 0.72, "push-ups": 0.95 };

/** Whoever cheers has something else to shout after a while. */
const SHOUT_SECONDS = 2.5;

export interface Speech {
  agentId: AgentId;
  words: string;
}

interface Member {
  figure: Figure;
  /** Picks another line each time you do something to them. */
  mishaps: number;
  isAway: boolean;
  tag: NameTag;
  giveBack: () => void;
}

/** A figure for everybody in the room, you included. */
export class Crowd {
  readonly object = new Group();
  readonly #simulation: OfficeSimulation;
  readonly #wardrobe: Wardrobe;
  readonly #members = new Map<AgentId, Member>();
  readonly #you: Figure;
  #talk: DeskTalk | null = null;
  #speeches: readonly Speech[] = [];
  #time = 0;
  #teams: TeamMarks = new Map();
  #work: WorkList = {};

  constructor(simulation: OfficeSimulation, wardrobe: Wardrobe, revolver: Object3D) {
    this.#simulation = simulation;
    this.#wardrobe = wardrobe;
    this.#you = new Figure(wardrobe.forYou(), revolver);
    this.object.add(this.#you.object);
  }

  /** What is being said at the desk you stand at, shown above people's heads. */
  hear(talk: DeskTalk | null): void {
    this.#talk = talk;
  }

  /** Who has something to say to the room, at the meeting table or in the ring. */
  letSpeak(speeches: readonly Speech[]): void {
    this.#speeches = speeches;
  }

  /** In whose colours everybody's name tag is. */
  showTeams(teams: TeamMarks): void {
    this.#teams = teams;
  }

  /** Who is looking something up, who is building and who is testing. */
  showWork(work: WorkList): void {
    this.#work = work;
  }

  /** `eyes` is where you look from when you see the room as yourself, and null when you see it from above. */
  update(seconds: number, eyes: Point | null): void {
    const { you, people, fight } = this.#simulation;
    this.#time += seconds;
    this.#you.update(seconds, { position: you.position, facing: you.facing, pose: you.pose, speed: you.speed, inHand: inYourHand(you), noteColor: "", height: you.height, size: 1 });
    this.#you.object.visible = eyes === null;

    for (const [id, member] of this.#members) if (!people.has(id)) this.#dismiss(id, member);
    const isBoxing = fight !== null && fight.phase !== "gathering";
    for (const person of people.values()) this.#updateMember(seconds, person, eyes, isBoxing);
  }

  #updateMember(seconds: number, person: Person, eyes: Point | null, isBoxing: boolean): void {
    const { agent, position, facing, pose, inHand, mishap } = person;
    const isWhole = mishap === null || mishap.size === 1;
    const isGone = mishap?.size === 0;
    const member = this.#members.get(agent.id) ?? this.#welcome(person);
    const { figure, tag } = member;
    figure.update(seconds, {
      position, facing, pose, inHand, speed: person.speed, noteColor: STATE_COLORS[agent.state], height: person.height, size: mishap?.size ?? 1,
    });
    figure.object.visible = eyes === null || distance(position, eyes) > ARMS_LENGTH;
    const height = TAG_ABOVE[pose] ?? (person.isSeated ? TAG_ABOVE_SEATED : TAG_ABOVE_STANDING);
    tag.object.position.y = approach(tag.object.position.y, height, 8, seconds);
    // In pieces, the words of the bang are in its place.
    tag.object.visible = eyes === null && isWhole && person.meltdown === null;
    if (isGone && !member.isAway) member.mishaps++;
    member.isAway = isGone;
    tag.show(agent, {
      now: this.#partOf(agent.id)?.now ?? null,
      kind: this.#work[agent.id] ?? null,
      words: this.#wordsOf(person, member),
      teamColor: this.#teams.get(agent.source)?.color ?? null,
      // Around the ring they would hide the fight.
      isBubbleOnly: isBoxing && this.#simulation.isAtTheRing(agent.id),
    });
  }

  #wordsOf(person: Person, { mishaps }: Member): string | null {
    const { id } = person.agent;
    const turn = person.pose === "cheer" ? Math.floor(this.#time / SHOUT_SECONDS) : mishaps;
    return exclaimedBy(person, turn) ?? this.#speeches.find(({ agentId }) => agentId === id)?.words ?? this.#lastWordsOf(id) ?? mutteredBy(person, this.#time);
  }

  #partOf(id: AgentId): Conversation | undefined {
    return this.#talk ? partOf(this.#talk, id) : undefined;
  }

  #lastWordsOf(id: AgentId): string | null {
    const said = this.#partOf(id)?.utterances.findLast(({ from }) => from === id);
    if (!said) return null;
    const words = picturesInWords(said.text);
    return said.streaming ? `…${words.slice(-MOST_WORDS)}` : words;
  }

  #welcome(person: Person): Member {
    const { look, giveBack } = this.#wardrobe.forSomebody();
    const member: Member = { figure: new Figure(look), tag: new NameTag(), giveBack, mishaps: 0, isAway: false };
    member.tag.object.position.y = TAG_ABOVE_STANDING;
    member.figure.object.add(member.tag.object, clickableBody({ on: "talk", leadId: person.agent.leadId ?? person.agent.id }));
    this.object.add(member.figure.object);
    this.#members.set(person.agent.id, member);
    return member;
  }

  #dismiss(id: AgentId, { figure, tag, giveBack }: Member): void {
    tag.object.removeFromParent();
    figure.dispose();
    giveBack();
    this.#members.delete(id);
  }
}

const inYourHand = ({ pose, isArmed }: You): InHand => (pose === "hammer" ? "hammer" : pose === "extinguish" ? "extinguisher" : isArmed ? "revolver" : toolFor(pose));
