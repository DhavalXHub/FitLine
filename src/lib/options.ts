import type { Equipment } from "./exercises";
import type { Goal, Length, Level } from "./plan";

export type Option<T extends string> = [value: T, label: string, help: string];
export const GOALS: Option<Goal>[] = [
  ["lose-weight", "Lose weight", "More movement, shorter rests"],
  ["build-muscle", "Build muscle", "Heavier sets, longer rests"],
  ["improve-endurance", "Get fitter", "Last longer without getting tired"],
  ["stay-fit", "Stay healthy", "A bit of everything"],
];
export const LEVELS: Option<Level>[] = [
  ["beginner", "I'm new", "Little or no exercise lately"],
  ["intermediate", "I exercise sometimes", "I know the basic moves"],
  ["advanced", "I exercise every week", "I want a challenge"],
];
export const KIT: Option<Equipment>[] = [
  ["none", "No equipment", "Just my body, at home or outside"],
  ["dumbbell", "Dumbbells", "A pair of weights at home"],
  ["gym", "A gym", "Machines, bars and weights"],
];
export const LENGTHS: Option<Length>[] = [
  ["quickie", "15 minutes", "3 or 4 exercises"],
  ["classic", "30 minutes", "5 or 6 exercises"],
  ["power", "45 minutes", "7 to 9 exercises"],
  ["beast", "60 minutes or more", "8 to 12 exercises"],
];
