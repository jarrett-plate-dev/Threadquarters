import type { Model, Project } from "@office/core";
import type { PretendTeam } from "./pretendTeam.ts";

/** What a pretend team has to work with, and what happens to it. */
export interface Scene {
  projects: Omit<Project, "source">[];
  models: Omit<Model, "source">[];
  /** By project. A project that isn't here isn't in git. */
  branches: Record<string, string[]>;
  /** What people show each other: files in pictures/, by name. */
  pictures: string[];
  play(team: PretendTeam): void;
}

export const EFFORTS = [
  { id: "low", name: "Low" },
  { id: "medium", name: "Medium" },
  { id: "high", name: "High" },
];
