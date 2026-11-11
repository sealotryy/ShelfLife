import { daysLeft, freshnessLabel } from "../services/freshness";

export default function FreshnessBadge({ expires }: { expires?: string | null }) {
  const { text, className } = freshnessLabel(daysLeft(expires));
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{text}</span>;
}
