import Library from "@/components/Library";
import { useStore } from "@/lib/store";

export default function Exercises() {
  const { profile } = useStore();
  return (
    <div>
      <h1>Exercises</h1>
      <p className="quiet mb-8 mt-3 max-w-[60ch] text-lg">Open one to see the 3D guide, a video and the muscles it works.</p>
      <Library kit={profile.equipment ?? undefined} />
    </div>
  );
}
