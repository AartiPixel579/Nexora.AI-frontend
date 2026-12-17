/**
 * The hosted chat page: /c/<publishable key>
 *
 * Companies share this link, put it behind a "Chat with us" button, or open it in the
 * website bubble (widget.js loads it with ?embed=1: no margins, the full frame).
 */
import type { Metadata } from "next";

import { ChatWindow } from "@/components/ChatWindow";

export const metadata: Metadata = { title: "Chat", robots: { index: false } };

type Props = {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ embed?: string }>;
};

export default async function ChatPage({ params, searchParams }: Props) {
  const { key } = await params;
  const { embed } = await searchParams;
  return <ChatWindow publishableKey={decodeURIComponent(key)} embedded={embed === "1"} />;
}
