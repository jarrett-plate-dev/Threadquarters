import { ACESFilmicToneMapping, Color, MathUtils, PCFShadowMap, Scene, WebGLRenderer } from "three";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { HALVES, PLAIN_LOOK, type Card, type DeskTalk, type Half, type Look, type Timer, type WorkList } from "@office/core";
import { FILING_SPOTS } from "../simulation/floorPlan.ts";
import { ROOM_FOCUS, type Focus } from "../simulation/focus.ts";
import type { Happening } from "../simulation/happenings.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { halfOfDesk } from "../simulation/pieces.ts";
import type { TeamMark, TeamMarks } from "../shared/teamLook.ts";
import type { WorkCounts } from "../shared/workWords.ts";
import { BoardSurface } from "./boardSurface.ts";
import { OfficeCamera } from "./camera/officeCamera.ts";
import { Cartoon } from "./cartoon/cartoon.ts";
import { Flames } from "./cartoon/flames.ts";
import { Sprinklers } from "./cartoon/sprinklers.ts";
import { Crowd, type Speech } from "./people/crowd.ts";
import { Wardrobe } from "./people/wardrobe.ts";
import { PetModels } from "./pets/petModels.ts";
import { Clock } from "./room/clock.ts";
import { Door } from "./room/door.ts";
import type { Sign } from "./room/doorSign.ts";
import { FilingCabinet } from "./room/filingCabinet.ts";
import { Furniture } from "./room/furniture.ts";
import { openFurnitureShop, type FurnitureShop } from "./room/furnitureShop.ts";
import { Lighting } from "./room/lighting.ts";
import { buildLogbook } from "./room/logbook.ts";
import { WorkAreas } from "./room/looks/areas.ts";
import { LooseComputers } from "./room/looseComputers.ts";
import { RingModel } from "./room/ring.ts";
import { Shell } from "./room/shell.ts";
import { TeamCarpet } from "./room/teamCarpet.ts";
import { Whiteboard } from "./room/whiteboard.ts";
import type { DeskLife } from "./room/workDesk.ts";
import { focusAt } from "./shared/focusable.ts";

const SHARPEST = 1.5;
/** One notch of a mouse wheel, in pixels. */
const NOTCH = 100;
/** What the board, the signs and the cartoon words are painted with. A canvas doesn't wait for a font by itself. */
const LETTERS = ["500", "600", "italic 600"];

/** Draws the simulation. It reads where everybody is and never moves anybody. */
export class OfficeView {
  readonly #simulation: OfficeSimulation;
  readonly #container: HTMLElement;
  readonly #scene = new Scene();
  readonly #renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  readonly #labels = new CSS2DRenderer();
  readonly #surface: BoardSurface;
  readonly #camera: OfficeCamera;
  readonly #crowd: Crowd;
  readonly #shell = new Shell();
  readonly #lighting = new Lighting();
  readonly #doors = eachHalf((half) => new Door(half));
  readonly #carpets = eachHalf((half) => new TeamCarpet(half));
  readonly #areas = new WorkAreas();
  readonly #pets = new PetModels();
  readonly #whiteboard = new Whiteboard();
  readonly #cabinet = new FilingCabinet();
  readonly #clock = new Clock();
  readonly #furniture: Furniture;
  readonly #looseComputers = new LooseComputers();
  readonly #ring = new RingModel();
  readonly #cartoon = new Cartoon();
  readonly #flames = new Flames();
  readonly #sprinklers = new Sprinklers();
  #focus: Focus = ROOM_FOCUS;
  #whenZoomed: (metres: number) => void = () => {};
  #look: Look = PLAIN_LOOK;
  #marks: TeamMark[] = [];
  #isPrepared = false;

  static async open(container: HTMLElement, simulation: OfficeSimulation): Promise<OfficeView> {
    const [wardrobe, shop] = await Promise.all([Wardrobe.open(), openFurnitureShop(), ...LETTERS.map((font) => document.fonts.load(`${font} 30px "Barlow Condensed"`))]);
    return new OfficeView(container, simulation, wardrobe, shop);
  }

  private constructor(container: HTMLElement, simulation: OfficeSimulation, wardrobe: Wardrobe, shop: FurnitureShop) {
    this.#container = container;
    this.#simulation = simulation;
    this.#camera = new OfficeCamera(simulation);
    this.#crowd = new Crowd(simulation, wardrobe, shop("revolver"));
    this.#furniture = new Furniture(shop, (object) => this.#renderer.compileAsync(object, this.#camera.camera, this.#scene));

    this.#scene.background = new Color("#0b0c0f");
    this.#scene.add(this.#shell.object, this.#furniture.object, this.#lighting.object, buildLogbook(), this.#clock.object, this.#cartoon.object);
    this.#scene.add(this.#whiteboard.object, this.#cabinet.object, this.#crowd.object, this.#looseComputers.object, this.#ring.object);
    this.#scene.add(this.#flames.object, this.#sprinklers.object, this.#areas.object, this.#pets.object);
    for (const half of HALVES) this.#scene.add(this.#doors[half].object, this.#carpets[half].object);

    this.#renderer.toneMapping = ACESFilmicToneMapping;
    this.#renderer.toneMappingExposure = 1.15;
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = PCFShadowMap;
    this.#renderer.setPixelRatio(Math.min(devicePixelRatio, SHARPEST));
    this.#labels.domElement.className = "label-layer";
    container.append(this.#renderer.domElement, this.#labels.domElement);
    this.#surface = new BoardSurface(container);
    // Not on the board in front of it, which has its own to scroll. A touchpad sends many small bits instead of notches.
    this.canvas.addEventListener("wheel", ({ deltaY, deltaMode }) => this.zoom(MathUtils.clamp(deltaMode === WheelEvent.DOM_DELTA_PIXEL ? deltaY / NOTCH : Math.sign(deltaY), -1, 1)), { passive: true });
  }

  /** What you point at, or put your thumb on. */
  get canvas(): HTMLCanvasElement {
    return this.#renderer.domElement;
  }

  /** Further away, or closer when below 0. One notch of the wheel is 1. */
  zoom(notches: number): void {
    this.#camera.zoom(notches);
    this.#whenZoomed(this.#camera.arm);
  }

  /** Starts from that many metres back, and says it when you zoom. */
  lookFrom(metres: number, whenZoomed: (metres: number) => void): void {
    this.#camera.arm = metres;
    this.#whenZoomed = whenZoomed;
  }

  /** Where the board's screen goes. */
  get boardElement(): HTMLElement {
    return this.#surface.element;
  }

  showDoor(half: Half, sign: Sign): void {
    this.#doors[half].show(sign);
  }

  /** Who works on which side. With a third team, its people are recognised by their name tags only. */
  showTeams(teams: TeamMarks): void {
    this.#marks = [...teams.values()];
    this.#layCarpets();
    this.#crowd.showTeams(teams);
  }

  /** The floor, the walls, the carpets and the desks you chose. */
  showLook(look: Look): void {
    this.#look = look;
    this.#layCarpets();
    this.#furniture.showDesks(look.desks);
  }

  showWork(work: WorkList, counts: WorkCounts): void {
    this.#crowd.showWork(work);
    this.#areas.show(counts);
  }

  showCards(cards: Card[], teams: TeamMarks): void {
    this.#whiteboard.show(cards, teams);
  }

  showRecommendations(count: number): void {
    this.#cabinet.show(count);
  }

  showTimer(timer: Timer | null): void {
    this.#clock.show(timer);
  }

  showRadio(isPlaying: boolean): void {
    this.#furniture.showRadio(isPlaying);
  }

  /** What was over in a moment. */
  showHappenings(happenings: readonly Happening[]): void {
    this.#cartoon.show(happenings);
  }

  showTalk(talk: DeskTalk | null): void {
    this.#crowd.hear(talk);
  }

  /** Whoever has something to say to the room. */
  showSpeeches(speeches: readonly Speech[]): void {
    this.#crowd.letSpeak(speeches);
  }

  lookAt(focus: Focus): void {
    this.#focus = focus;
    this.#camera.lookAt(focus);
    this.#surface.show(focus.on === "board");
  }

  /** Tells what a click in the room was meant for. */
  onPick(pick: (focus: Focus) => void): void {
    const focusUnder = ({ clientX, clientY }: MouseEvent) => {
      const { left, top, width, height } = this.#container.getBoundingClientRect();
      return focusAt(this.#camera.camera, this.#scene, (clientX - left) / width, (clientY - top) / height);
    };
    const { canvas } = this;
    canvas.addEventListener("click", (event) => {
      const focus = focusUnder(event);
      if (focus) pick(focus);
    });
    canvas.addEventListener("pointermove", (event) => {
      canvas.style.cursor = focusUnder(event) ? "pointer" : "";
    });
  }

  resize(width: number, height: number, panel: number): void {
    this.#renderer.setSize(width, height);
    this.#labels.setSize(width, height);
    this.#surface.resize(width, height);
    this.#camera.resize(width, height, panel);
  }

  render(seconds: number): void {
    const { on } = this.#focus;
    for (const half of HALVES) this.#doors[half].update(seconds, this.#simulation.isDoorOpen(half));
    this.#cabinet.update(seconds, on === "cabinet", FILING_SPOTS.map((spot) => this.#simulation.isFilingAt(spot)));
    this.#furniture.update(seconds, this.#simulation, (desk) => this.#lifeAt(desk));
    this.#showNonsense(seconds);
    this.#shell.show({ front: this.#simulation.layout.front, look: this.#look, breaches: this.#simulation.breaches });
    this.#shell.update(seconds);
    this.#pets.update(seconds, this.#simulation.pets);
    this.#clock.update();
    this.#cartoon.update(seconds);
    this.#camera.update(seconds);
    this.#lighting.follow(this.#camera.sight);
    this.#crowd.update(seconds, on === "board" || on === "cabinet" || on === "logbook" ? this.#camera.camera.position : null);
    this.#prepare();
    this.#renderer.render(this.#scene, this.#camera.camera);
    this.#labels.render(this.#scene, this.#camera.camera);
    this.#surface.render(this.#camera.camera);
  }

  /** Asks for everything at once, also for what isn't in the picture yet. One by one takes much longer, and the picture would stop each time you get somewhere. */
  #prepare(): void {
    if (this.#isPrepared) return;
    this.#isPrepared = true;
    this.#renderer.compile(this.#scene, this.#camera.camera);
  }

  /** Computers in the air, desks on fire, and a boxing ring. */
  #showNonsense(seconds: number): void {
    const { looseComputers, flames, isRaining, fight, isRingDown, layout, you } = this.#simulation;
    this.#looseComputers.show(looseComputers);
    this.#ring.update(seconds, { isWanted: fight !== null, isDown: isRingDown, at: layout.ring.at });
    this.#flames.update(seconds, layout.desks, flames, you.position);
    this.#sprinklers.update(seconds, isRaining, layout.front);
  }

  #layCarpets(): void {
    for (const half of HALVES) this.#carpets[half].show(this.#marks.find((mark) => mark.half === half) ?? null, this.#look.carpets);
  }

  #lifeAt(index: number): DeskLife {
    const here = [...this.#simulation.people.values()].filter(({ place, leaving }) => place.desk === index && !leaving);
    const lead = here.find(({ agent }) => agent.leadId === null);
    const isAsleep = here.length > 0 && here.every((person) => person.isAsleep);
    const isYours = this.#simulation.yourDesk === index;
    const isFree = this.#simulation.isFree(index);
    return {
      hasComputer: this.#simulation.hasComputer(index),
      lamp: isAsleep ? "asleep" : here.length > 0 || isYours ? "on" : "empty",
      screen: isYours ? "yours" : isFree ? "free" : isAsleep ? "off" : (lead?.agent.state ?? "off"),
      opens: isFree ? { on: "free-desk", desk: index, half: halfOfDesk(index) } : null,
      helpers: this.#simulation.layout.desks[index]!.helperSeats.map((seat) => here.some((person) => person.place.spot === seat && person.isSeated && !person.isAsleep && person.seat === person.place)),
    };
  }
}

const eachHalf = <T>(build: (half: Half) => T): Record<Half, T> => ({ left: build("left"), right: build("right") });
