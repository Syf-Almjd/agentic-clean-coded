import type { ReactNode } from "react";
import "./game.css";

export const metadata = { title: "Cyber Clash" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', system-ui, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
