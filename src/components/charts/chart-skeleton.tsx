import { UiText } from "@/lib/locale";
import { sourceProps } from "@/lib/source-location";

/** Chart body for AsyncView.loading. Keep the card title visible during the request. */
export function ChartSkeleton({
  variant = "bars",
  label,
  ...rest
}: {
  variant?: "bars" | "ring" | "metric" | "trend";
  label?: string;
}) {
  const ring = variant === "ring";
  if (variant === "metric") return <span {...sourceProps(rest)} data-slot="chart-skeleton" role="status" className="inline-flex h-10 items-end gap-2 text-[var(--tier0-skeleton-base)] dark:text-[var(--progress-track)]">
    <span className="sr-only">{label ?? <UiText id="loading"/>}</span>
    <span aria-hidden="true" className="h-8 w-24 rounded-sm bg-current motion-safe:animate-pulse"/>
  </span>;
  return (
    <div {...sourceProps(rest)} data-slot="chart-skeleton" role="status">
      <span className="sr-only">{label ?? <UiText id="loading" />}</span>
      <div
        aria-hidden="true"
        className="flex min-w-0 flex-wrap items-center justify-center gap-5 text-[var(--tier0-skeleton-base)] motion-safe:animate-pulse dark:text-[var(--progress-track)]"
      >
        {variant === "trend" ? <svg aria-hidden="true" viewBox="0 0 400 100" preserveAspectRatio="none" className="h-32 w-full">
          {[20,50,80].map(y => <path key={y} d={`M0 ${y}H400`} stroke="currentColor" strokeDasharray="3 5"/>)}
        </svg> : <>
        {ring && <span className="size-28 rounded-full border-[11px] border-current" />}
        <div className={ring ? "w-36 max-w-full space-y-4" : "w-full space-y-4"}>
          {[0, 1, 2].map((row) => (
            <div key={row}>
              <div className="flex h-5 items-center justify-between gap-4">
                <span className="h-2 w-12 rounded-sm bg-current" />
                <span className="h-2 w-8 rounded-sm bg-current" />
              </div>
              {!ring && <div className="mt-1 h-[var(--progress-thickness)] rounded-full bg-current" />}
            </div>
          ))}
        </div></>}
      </div>
    </div>
  );
}
