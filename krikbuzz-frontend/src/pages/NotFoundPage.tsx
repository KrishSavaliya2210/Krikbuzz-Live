import { Link } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";

export default function NotFoundPage() {
  return (
    <div className="card empty-card">
      <PageHeader title="Page not found" intro="That page does not exist." />
      <p>
        <Link to="/" className="button primary">Go to the live scoreboard</Link>
      </p>
    </div>
  );
}
