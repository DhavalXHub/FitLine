import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { exerciseName } from "@/lib/exercises";
import { VIDEO } from "@/lib/videos";

export const Thumb = ({ id, className = "" }: { id: string; className?: string }) => (
  <img src={`https://i.ytimg.com/vi/${VIDEO[id]}/mqdefault.jpg`} alt="" loading="lazy" width={320} height={180} className={`thumb aspect-video object-cover ${className}`} />
);

/** Loads YouTube only after a press, so the page stays fast and nothing is sent before then. */
export default function Video({ id, className = "" }: { id: string; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(false), [id]);
  if (on) return <iframe className={`aspect-video w-full ${className}`} src={`https://www.youtube-nocookie.com/embed/${VIDEO[id]}?autoplay=1&rel=0`} title={`How to do: ${exerciseName(id)}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />;
  return (
    <button type="button" className={`group relative block aspect-video w-full overflow-hidden ${className}`} aria-label={`Play video: ${exerciseName(id)}`} onClick={() => setOn(true)}>
      <Thumb id={id} className="h-full w-full" />
      <span className="absolute inset-0 grid place-items-center"><span className="grid h-16 w-16 place-items-center rounded-full bg-ink text-chalk transition-transform group-hover:scale-105"><Play aria-hidden /></span></span>
    </button>
  );
}
