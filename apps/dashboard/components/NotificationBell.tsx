"use client";

/**
 * The bell in the top bar (backend decision 0028). The number is what waits for you (to do)
 * plus your unread news. Clicking an item opens its page; "Mark all as read" clears the news.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useMarkNotificationsRead, useNotifications } from "@/lib/notifications";

import { Button, FormMessage, Spinner } from "./ui";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const box = useRef<HTMLDivElement>(null);
  const bell = useNotifications();
  const markRead = useMarkNotificationsRead();
  const count = bell.data?.count ?? 0;
  const items = bell.data?.items ?? [];
  const hasUnreadNews = items.some(
    (item) => item.unread && !item.kind.endsWith("_waiting"), // to-do items stay
  );

  // Close on Escape or a click outside
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const label = count > 0 ? `Notifications (${count} new)` : "Notifications";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 lg:border-transparent lg:bg-transparent lg:text-[#cfe3e8] lg:hover:border-transparent lg:hover:bg-white/8 lg:hover:text-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-cyan-400/35 dark:hover:text-white lg:dark:border-transparent lg:dark:bg-transparent"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {count > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-semibold text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-label="Notifications"
          className="absolute right-0 z-30 mt-2 flex max-h-[70vh] w-96 text-nx-ink lg:right-auto lg:left-0 max-w-[calc(100vw-2rem)] flex-col rounded-lg border border-slate-200 bg-white shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-2">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {hasUnreadNews ? (
              <Button
                variant="secondary"
                onClick={() => markRead.mutate()}
                disabled={markRead.isPending}
              >
                Mark all as read
              </Button>
            ) : null}
          </div>
          <div className="overflow-auto">
            {bell.isPending ? <Spinner /> : null}
            {bell.isError ? (
              <FormMessage kind="error">{errorMessage(bell.error)}</FormMessage>
            ) : null}
            {bell.data && items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-slate-600">Nothing new.</p>
            ) : null}
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.link}
                    onClick={() => setOpen(false)}
                    className={`block px-4 py-3 text-sm hover:bg-slate-50 ${
                      item.unread ? "bg-indigo-50/50 text-slate-900" : "text-slate-600"
                    }`}
                  >
                    <span className="block">{item.text}</span>
                    <span className="block text-xs text-slate-500">
                      {item.kind.endsWith("_waiting") ? "To do · " : ""}
                      {formatDate(item.at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
