import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Commit Hall of Fame",
  description: "Celebrating the commit messages your coworkers hoped you'd never see",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
