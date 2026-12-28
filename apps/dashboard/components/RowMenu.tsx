"use client";

/**
 * A row's "More actions" menu (decision 0011): Knowledge sources, Team. A native <details>,
 * so it works with the keyboard; it closes after a choice or when focus leaves it.
 */
import { Children, useRef, type ComponentProps, type ReactNode } from "react";

export function RowMenu({ name, children }: { name: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  if (Children.toArray(children).length === 0) return null;
  const close = () => menu.current?.removeAttribute("open");
  return (
    <details
      ref={menu}
      className="relative"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("[data-menu-item]")) close();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
      }}
    >
      <summary
        aria-label={`More actions for ${name}`}
        className="flex min-h-10 cursor-pointer list-none items-center rounded-[10px] border border-nx-field px-3 text-nx-ink hover:bg-nx-page dark:border-[#2a4b55] dark:text-[#e6f0f3] dark:hover:bg-white/6 [&::-webkit-details-marker]:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </summary>
      <div
        role="group"
        aria-label={`Actions for ${name}`}
        className="absolute right-0 z-20 mt-1 flex min-w-48 flex-col rounded-xl border border-nx-line bg-white py-1 shadow-lg dark:border-nx-line-dark dark:bg-nx-card-dark"
      >
        {children}
      </div>
    </details>
  );
}

export function MenuItem({
  danger = false,
  ...props
}: ComponentProps<"button"> & { danger?: boolean }) {
  return (
    <button
      type="button"
      data-menu-item
      className={`px-4 py-2 text-left text-sm font-medium hover:bg-nx-page disabled:opacity-50 dark:hover:bg-white/6 ${
        danger ? "text-[#b3261e] dark:text-rose-300" : "text-nx-ink dark:text-[#e6f0f3]"
      }`}
      {...props}
    />
  );
}
