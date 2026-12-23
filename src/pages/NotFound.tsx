import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <main className="wrap grid justify-items-start gap-5 py-20">
      <h1>Page not found</h1>
      <p>The link may be old or mistyped.</p>
      <Link className="btn btn-main" to="/dashboard">Go to today</Link>
    </main>
  );
}
