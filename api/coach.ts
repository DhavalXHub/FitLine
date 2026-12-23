import { handleCoach, type CoachEnv } from "../server/coach.js";

export const maxDuration = 60;
export const POST = (req: Request) => handleCoach(req, process.env as CoachEnv);
