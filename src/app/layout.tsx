import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Commit Hall of Fame",
  description: "The best (worst) commit messages from real repositories",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <main style={{ maxWidth: "800px", margin: "0 auto", padding: "24px" }}>
          {children}
        </main>
      </body>
    </html>
  );
}
