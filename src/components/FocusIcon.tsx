import { BicepsFlexed, Dumbbell, Footprints, HeartPulse, PersonStanding, Target } from "lucide-react";
import type { Focus } from "@/lib/exercises";

const ICON = { push: Dumbbell, pull: BicepsFlexed, legs: Footprints, full: PersonStanding, cardio: HeartPulse, core: Target };

export default function FocusIcon({ focus, small }: { focus: Focus; small?: boolean }) {
  const Icon = ICON[focus];
  return <span className={`badge ${small ? "sm" : ""}`} aria-hidden><Icon /></span>;
}
