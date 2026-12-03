import type { Metadata } from "next";
import { Summary } from "./summary";

export const metadata: Metadata = { title: "סיכום · מעריך" };

export default function Page() {
  return <Summary />;
}
