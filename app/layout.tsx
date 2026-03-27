import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Private Notebook",
  description: "Local-first AI workspace for chat and document Q&A"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
