import { Link } from "react-router-dom";
import { ArrowLeft, Clapperboard } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Clapperboard size={40} className="text-gold" />
      <h1 className="mt-6 font-display text-7xl text-cream">404</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
        This scene doesn&apos;t exist. Let&apos;s roll the opening credits again.
      </p>
      <Link to="/" className="btn-gold mt-8">
        <ArrowLeft size={15} /> Back to home
      </Link>
    </div>
  );
}
