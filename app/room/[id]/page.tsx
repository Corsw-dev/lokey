import type { Metadata } from "next";
import { SetScreen } from "@/components/SetScreen";
import { QUEUE, SLOW_RNB } from "@/lib/queue";

/** The built-in room. One id today; any other id is a 404 (`dynamicParams`). */
export function generateStaticParams() {
  return [{ id: SLOW_RNB.id }];
}

export const dynamicParams = false;

export const metadata: Metadata = {
  title: `${SLOW_RNB.name} · Lokey`,
  description: "Sessions, sets and slow ones. DJ sessions, radio sets and late-night singles.",
};

export default function RoomPage() {
  return <SetScreen name={SLOW_RNB.name} tracks={QUEUE} />;
}
