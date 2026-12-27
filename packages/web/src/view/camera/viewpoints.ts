import { Vector3 } from "three";
import type { AgentId } from "@office/core";
import { CABINETS, LECTERN, ROOM, WHITEBOARD } from "../../simulation/floorPlan.ts";
import type { Focus } from "../../simulation/focus.ts";
import { clamp, placedAt, type Point } from "../../simulation/geometry.ts";
import type { OfficeSimulation } from "../../simulation/officeSimulation.ts";

const DEGREES = Math.PI / 180;

export interface Viewpoint {
  position: Vector3;
  target: Vector3;
  /** Seen from side to side, in degrees, on a screen of the usual shape or narrower. */
  width: number;
  /** Moves the picture aside for the panel on the right: 1 when there is a panel. */
  panel: number;
}

/** How steeply the camera looks down on you, and how much it shows from side to side, in degrees. */
const PITCH = 55 * DEGREES;
const FOLLOW_WIDTH = 90;
/** In degrees, from top to bottom. On a narrow screen this decides instead of the width. */
export const TALLEST_VIEW = 75;
/** Of half the picture. Close to a side wall the camera stays behind, so you see the wall and what you did to it. */
const LEAST_ROOM_ASIDE = 0.45;
/** The same towards the back wall and the open side, for every metre the camera is away. Beyond them it is only dark. */
const LEAST_ROOM_BEYOND = 0.27;
const FARTHEST_LEAN = 3.5;
/** From the front row, a fight fills more of the picture. */
const CLOSER_AT_FIGHTS = 0.74;
const EYE_HEIGHT = 1.62;
const BOARD_WIDTH = 74;
const BOARD_MARGIN = 1.07;

/** `aspect` is width over height, at most the usual screen's. */
export function viewpointFor(focus: Focus, simulation: OfficeSimulation, arm: number, aspect: number): Viewpoint {
  const { front } = simulation.layout;
  switch (focus.on) {
    case "room": {
      const away = simulation.fight ? arm * CLOSER_AT_FIGHTS : arm;
      return fromAbove(insideOf(leaningTowards(simulation.you.position, simulation.spectacle), front, away, aspect), away, 0);
    }
    case "connect":
    case "timer":
    case "note":
    case "radio":
    case "fight":
    case "help":
      return fromAbove(insideOf(simulation.you.position, front, arm, aspect), arm, 1);
    case "shop":
      return fromAbove(insideOf(simulation.novelty ?? simulation.you.position, front, arm, aspect), arm, 1);
    case "talk":
      return fromAbove(placeOf(focus.leadId, simulation), 6.2, 1);
    case "free-desk":
      return fromAbove(simulation.layout.desks[focus.desk]!.at, 6.2, 1);
    case "meeting":
      return atTable(simulation, aspect);
    case "board":
      return atBoard(aspect);
    case "cabinet":
      return {
        position: new Vector3(CABINETS.x, EYE_HEIGHT + 0.35, CABINETS.z + 1.55),
        target: new Vector3(CABINETS.x, 1, CABINETS.z + 0.3),
        width: 78,
        panel: 1,
      };
    case "logbook":
      return {
        position: new Vector3(LECTERN.x, EYE_HEIGHT + 0.12, LECTERN.z + 0.95),
        target: new Vector3(LECTERN.x, 1.02, LECTERN.z),
        width: 78,
        panel: 1,
      };
  }
}

/** A look at whoever is flying, without losing yourself out of sight. */
function leaningTowards(you: Point, spectacle: Point | null): Point {
  if (!spectacle) return you;
  const [dx, dz] = [spectacle.x - you.x, spectacle.z - you.z];
  const part = Math.min(0.5, FARTHEST_LEAN / Math.max(1, Math.hypot(dx, dz)));
  return { x: you.x + dx * part, z: you.z + dz * part };
}

/** `front` is where the floor ends. */
function insideOf({ x, z }: Point, front: number, arm: number, aspect: number): Point {
  const halfWidth = arm * Math.min(Math.tan((FOLLOW_WIDTH / 2) * DEGREES), Math.tan((TALLEST_VIEW / 2) * DEGREES) * aspect);
  const aside = halfWidth * LEAST_ROOM_ASIDE;
  // From far enough back, that is the middle of the room.
  const farthestAside = Math.max(0, ROOM.maxX - aside);
  const beyond = arm * LEAST_ROOM_BEYOND;
  return { x: clamp(x, -farthestAside, farthestAside), z: clamp(z, ROOM.minZ + beyond, front - beyond) };
}

function fromAbove({ x, z }: Point, arm: number, panel: number): Viewpoint {
  const target = new Vector3(x, 0.9, z);
  return { target, position: target.clone().add(new Vector3(0, Math.sin(PITCH) * arm, Math.cos(PITCH) * arm)), width: FOLLOW_WIDTH, panel };
}

/** From above your own chair, so you see everybody who came. */
function atTable({ layout }: OfficeSimulation, aspect: number): Viewpoint {
  const { at } = layout.meetingTable;
  const middle = placedAt(at, { x: 0.3, z: 0 });
  return fromAbove(middle, clamp(9 / Math.min(1, aspect), 9, 12), 1);
}

/** Just far enough back to see all of the board, whatever the shape of the window. */
function atBoard(aspect: number): Viewpoint {
  const middle = WHITEBOARD.bottom + WHITEBOARD.height / 2;
  const halfWidth = Math.tan((BOARD_WIDTH / 2) * DEGREES);
  const back = Math.max((WHITEBOARD.width * BOARD_MARGIN) / 2 / halfWidth, (WHITEBOARD.height * BOARD_MARGIN * 1.06 * aspect) / 2 / halfWidth);
  return {
    position: new Vector3(WHITEBOARD.x, middle, WHITEBOARD.z + back),
    target: new Vector3(WHITEBOARD.x, middle, ROOM.minZ),
    width: BOARD_WIDTH,
    panel: 0,
  };
}

/** You walk along with them, but not through the wall. */
function placeOf(leadId: AgentId, simulation: OfficeSimulation): Point {
  const lead = simulation.people.get(leadId);
  if (!lead) return simulation.you.position;
  return lead.mishap ? lead.place.spot : lead.position;
}
