import { getExercise } from "./exercises";

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const amount = (ex: string, n: number) =>
  getExercise(ex)?.mode === "time" ? (n >= 120 && n % 60 === 0 ? `${n / 60} min` : `${n} sec`) : `${n} ${n === 1 ? "rep" : "reps"}`;
export const num = (n: number) => Math.round(n).toLocaleString("en-GB");
export const niceDate = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...(key.slice(0, 4) !== String(new Date().getFullYear()) && { year: "numeric" }) });
export const duration = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);
