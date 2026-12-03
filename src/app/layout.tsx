import type { Metadata, Viewport } from "next";
import "@fontsource-variable/assistant";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "מעריך · חזקות ושברים לפסיכומטרי",
  description: "תרגול אינסופי של חוקי חזקות ושברים לפסיכומטרי, שמתכוונן לרמה שלך.",
  appleWebApp: { capable: true, title: "מעריך", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#111110" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
