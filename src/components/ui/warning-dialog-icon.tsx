import { Icon } from "@/components/admin/icon";
import { cn } from "@/lib/utils";

export function WarningDialogIcon({ className }: { className: string }): React.JSX.Element {
  return <Icon name="alert" weight="bold" className={cn("rotate-180 text-danger", className)} />;
}
