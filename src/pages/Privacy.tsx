import { Link } from "react-router-dom";
import Logo from "@/components/Logo";

const PARTS: [string, string[]][] = [
  ["Your camera", ["The form check runs inside your browser. Video is never uploaded, recorded or saved. Only the results are kept: how many reps were clean and which mistakes were seen."]],
  ["Without an account", ["Your plan, details and workouts stay in this browser. Clearing the browser’s data deletes them. You can also delete them from your profile."]],
  ["With an account", ["Your email, the details you enter, your plans and your workouts are stored in Google Firebase, under your account. A copy stays on this device so the app works offline.", "Age, height, weight and sex are optional. They are used only to estimate calories and are never sold or used for advertising."]],
  ["The coach", ["When you ask the coach something, your question and your training data go to Google Gemini to write the answer. That includes your first name, body details, plan and recent workouts, but not your email. If you do not use the coach, nothing is sent."]],
  ["Other services", ["Fonts come from Google Fonts. Exercise pictures come from YouTube, and a video loads only after you press play. The form check downloads its software from jsDelivr and Google. These services see your internet address, as any website does.", "FitLine has no advertising and no tracking cookies."]],
  ["Your choices", ["Your profile has buttons to download everything as a file and to delete your account with all its data."]],
];

export default function Privacy() {
  return (
    <div className="wrap max-w-[760px] py-5">
      <header><Link to="/" aria-label="FitLine home"><Logo /></Link></header>
      <main className="grid gap-10 py-12">
        <h1>What happens to your data</h1>
        {PARTS.map(([title, text]) => <section key={title}><h2>{title}</h2>{text.map((t) => <p key={t} className="quiet mt-3 text-lg">{t}</p>)}</section>)}
        <Link className="btn btn-main justify-self-start" to="/profile">Open my profile</Link>
      </main>
    </div>
  );
}
