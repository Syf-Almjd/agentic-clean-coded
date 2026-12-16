import type { ReactNode } from "react";

export const metadata = { title: "App" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", maxWidth: 420, margin: "64px auto", padding: "0 16px", color: "#1a1a1a" }}>
        {children}
      </body>
    </html>
  );
}
