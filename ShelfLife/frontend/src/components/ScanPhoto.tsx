import type { ScanResult } from "../types";

interface Props {
  src: string;
  items: ScanResult[];
}

/** The scanned photo with a labeled box around each food the model found. Boxes follow the
 *  review list: removing an item there removes its boxes here. */
export default function ScanPhoto({ src, items }: Props) {
  const boxes = items.flatMap((it) => (it.boxes ?? []).map((b) => ({ ...b, name: it.name })));
  return (
    <figure className="mx-auto w-fit">
      <div className="relative">
        <img src={src} alt="Your photo" className="block max-h-80 rounded-lg md:max-h-96" />
        {boxes.map((b, i) => (
          <div key={i} aria-hidden
            className="pointer-events-none absolute rounded-sm border-2 border-emerald-400 shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
            style={{ left: `${b.x1 * 100}%`, top: `${b.y1 * 100}%`,
                     width: `${(b.x2 - b.x1) * 100}%`, height: `${(b.y2 - b.y1) * 100}%` }}>
            <span className="absolute -top-px left-0 max-w-full -translate-y-full truncate rounded-t-sm bg-emerald-600 px-1 text-[10px] leading-4 text-white capitalize">
              {b.name} {Math.round(b.confidence * 100)}%
            </span>
          </div>
        ))}
      </div>
      {boxes.length > 0 && (
        <figcaption className="mt-1 text-center text-xs text-slate-500">
          {boxes.length} {boxes.length === 1 ? "thing" : "things"} found by ShelfLife's food detector, with how sure it is
        </figcaption>
      )}
    </figure>
  );
}
