"use client";
import * as M from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const Dropdown = M.Root;
export const DropdownTrigger = M.Trigger;
export function DropdownContent({ className, ...p }: M.DropdownMenuContentProps) {
  return (
    <M.Portal>
      <M.Content sideOffset={6} align="end" className={cn("z-50 min-w-[12rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-lg", className)} {...p} />
    </M.Portal>
  );
}
export const DropdownItem = ({ className, ...p }: M.DropdownMenuItemProps) => (
  <M.Item className={cn("flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-muted [&_svg]:size-4", className)} {...p} />
);
export const DropdownLabel = ({ className, ...p }: M.DropdownMenuLabelProps) => <M.Label className={cn("px-2 py-1.5 text-xs font-semibold text-muted-foreground", className)} {...p} />;
export const DropdownSeparator = () => <M.Separator className="my-1 h-px bg-border" />;
