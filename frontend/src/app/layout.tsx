import type { Metadata } from "next";
import "./globals.css";
import { AskAiAssistant } from "@/components/ask-ai-assistant";

export const metadata: Metadata = {
  title: "CaseFile | Your campus detective",
  description:
    "A smarter campus lost and found. Follow the clues, verify safely, bring it home.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        {children}
        <AskAiAssistant />
      </body>
    </html>
  );
}
