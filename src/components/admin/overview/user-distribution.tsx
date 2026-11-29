import type { UserCounts } from "@/features/activity/model";
import { Surface } from "../primitives";

const RADIUS = 70;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function UserDistribution({ users }: { users: UserCounts }) {
  const roles = [
    { name: "Customers", count: users.customers, stroke: "var(--color-burnt)", dot: "bg-burnt" },
    { name: "Business users", count: users.merchants, stroke: "var(--color-sky)", dot: "bg-sky" },
    { name: "Administrators", count: users.administrators, stroke: "var(--color-ink)", dot: "bg-ink" },
  ];
  const total = roles.reduce((sum, role) => sum + role.count, 0);
  const share = (count: number) => (total ? ((count / total) * 100).toFixed(1) : "0.0");
  const arcs = roles.map((role, index) => ({
    ...role,
    length: total ? (role.count / total) * CIRCUMFERENCE : 0,
    offset: total ? (roles.slice(0, index).reduce((sum, item) => sum + item.count, 0) / total) * CIRCUMFERENCE : 0,
  }));

  return (
    <Surface className="flex h-full flex-col gap-4">
      <div className="flex flex-col">
        <h2 className="text-base font-semibold leading-[22px] text-body">User distribution</h2>
        <p className="text-xs leading-[18px] text-subtle">Accounts by role</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        <div role="img" aria-label={roles.map((role) => `${role.name} ${role.count}`).join(", ")} className="relative size-[168px] shrink-0">
          <svg aria-hidden="true" viewBox="0 0 160 160" className="size-full -rotate-90">
            <circle cx="80" cy="80" r={RADIUS} fill="none" stroke="var(--color-mist)" strokeWidth="20" />
            {arcs.map((arc) =>
              arc.length > 0 ? (
                <circle
                  key={arc.name}
                  cx="80"
                  cy="80"
                  r={RADIUS}
                  fill="none"
                  stroke={arc.stroke}
                  strokeWidth="20"
                  strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                  strokeDashoffset={-arc.offset}
                />
              ) : null
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-[30px] font-bold leading-9 text-body">{total.toLocaleString()}</p>
            <p className="text-xs leading-[17px] text-subtle">Total users</p>
          </div>
        </div>

        <ul className="flex min-w-[160px] flex-1 flex-col justify-center gap-3">
          {roles.map((role) => (
            <li key={role.name} className="flex min-h-11 items-center gap-[10px]">
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${role.dot}`} />
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="text-[13px] font-semibold leading-[19px] text-body">{role.name}</p>
                <p className="text-xs leading-[17px] text-subtle">{share(role.count)}% of users</p>
              </div>
              <p className="text-lg font-bold leading-6 text-body">{role.count.toLocaleString()}</p>
            </li>
          ))}
        </ul>
      </div>
    </Surface>
  );
}
