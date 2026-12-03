import type { Metadata } from "next";
import { Play } from "./play";

export const metadata: Metadata = { title: "תרגול · מעריך" };

export default function Page() {
  return <Play />;
}
