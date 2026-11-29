import { chartCeiling, type DayCount } from "@/features/activity/model";
import { AssetImage } from "../asset-icon";
import { Icon } from "../icon";
import { InView } from "../in-view";
import { Surface } from "../primitives";

const PLOT_HEIGHT = 168;

function Bar({ value, ceiling, className, delay }: { value: number; ceiling: number; className: string; delay: number }) {
  return (
    <div className="flex h-[192px] w-full min-w-0 max-w-[30px] flex-col items-center justify-end gap-1">
      {value > 0 ? <span className="hidden text-xs leading-4 text-subtle sm:block">{value}</span> : null}
      <div
        className={`chart-bar w-full rounded-[3px] ${className}`}
        style={{ "--h": `${(value / ceiling) * PLOT_HEIGHT}px`, "--delay": `${delay}ms` } as React.CSSProperties}
      />
    </div>
  );
}

export function ActivityChart({ week }: { week: DayCount[] }) {
  const ceiling = chartCeiling(Math.max(...week.map((day) => Math.max(day.submitted, day.reviewed))));
  const ticks = [4, 3, 2, 1, 0].map((step) => (ceiling / 4) * step);
  const submitted = week.reduce((sum, day) => sum + day.submitted, 0);
  const reviewed = week.reduce((sum, day) => sum + day.reviewed, 0);

  return (
    <Surface className="flex h-full flex-col gap-4 shadow-card-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-[10px]">
          <Icon name="calendar" className="size-[18px] text-glyph max-md:hidden" />
          <h2 className="text-base font-semibold leading-[23px] text-body">Verification activity · last 7 days</h2>
        </div>
        <ul className="flex gap-5">
          <li className="flex items-center gap-[7px] text-xs leading-4 text-subtle">
            <AssetImage name="dot-submitted" width={7} height={7} />
            Submitted {submitted}
          </li>
          <li className="flex items-center gap-[7px] text-xs leading-4 text-subtle">
            <AssetImage name="dot-reviewed" width={7} height={7} />
            Reviewed {reviewed}
          </li>
        </ul>
      </div>

      <InView>
        <figure
          aria-label={`Last 7 days: ${week.map((day) => `${day.label} ${day.submitted} submitted, ${day.reviewed} reviewed`).join("; ")}`}
          className="flex h-[220px] gap-2 sm:gap-5"
        >
          <div aria-hidden className="flex h-[194px] w-7 shrink-0 flex-col items-center justify-between text-xs leading-4 text-subtle">
            {ticks.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
          <div className="grid min-w-0 flex-1 grid-cols-7">
            {week.map((day, index) => (
              <div key={day.day} className="flex min-w-0 flex-col items-center gap-2">
                <div className="flex w-full items-end justify-center gap-0.5 sm:gap-2">
                  <Bar value={day.submitted} ceiling={ceiling} className="bg-burnt" delay={index * 80} />
                  <Bar value={day.reviewed} ceiling={ceiling} className="bg-sky" delay={index * 80 + 120} />
                </div>
                <span className="text-xs leading-4 text-subtle">{day.label}</span>
              </div>
            ))}
          </div>
        </figure>
      </InView>
    </Surface>
  );
}
