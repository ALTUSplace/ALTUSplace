import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { Inbox, Search, Filter } from "lucide-react";

interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: "inbox" | "search" | "filter" | React.ReactNode;
  action?: EmptyStateAction;
  /** Secondary actions rendered as outline buttons under the description. */
  actions?: EmptyStateAction[];
  /** Free-form extra content (e.g. nearby-city chips) below the actions. */
  children?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon = "inbox", action, actions, children, className }: EmptyStateProps) {
  const Icon = typeof icon === "string"
    ? icon === "inbox" ? Inbox : icon === "search" ? Search : Filter
    : null;

  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-border-subtle bg-bg-surface px-6 py-16 text-center", className)}>
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-bg-muted">
        {Icon ? <Icon className="h-7 w-7 text-ink-tertiary" /> : icon}
      </div>
      <h3 className="text-base font-semibold text-ink-primary">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-ink-secondary">{description}</p>}
      {(action || (actions && actions.length > 0)) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {action && (
            <button
              onClick={action.onClick}
              className="inline-flex items-center gap-2 rounded-xl bg-accent-clay px-5 py-2.5 text-sm font-semibold text-[var(--primary-ink)] shadow-sm transition-all duration-200 hover:bg-accent-clay-hover hover:shadow-md active:scale-[0.98]"
            >
              {action.label}
            </button>
          )}
          {actions?.map((item) => (
            <button
              key={item.label}
              onClick={item.onClick}
              className="inline-flex items-center gap-2 rounded-xl border border-border-default px-5 py-2.5 text-sm font-semibold text-ink-secondary transition-all duration-200 hover:border-accent-clay hover:text-ink-primary active:scale-[0.98]"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}
