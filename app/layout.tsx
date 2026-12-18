import Link from "next/link";
import { authMode, currentOwner } from "./auth";
import "./style.css";

import type { ReactNode } from "react";

export const metadata = { title: "PetsCare" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const mode = authMode();
  const owner = await currentOwner();
  return (
    <html lang="ru">
      <body>
        <header className="site-header">
          <nav className="container site-nav" aria-label="Основная навигация">
            <Link className="site-brand" href="/">
              <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
                <ellipse cx="6" cy="17" rx="4" ry="6" />
                <ellipse cx="15" cy="9" rx="4" ry="6" />
                <ellipse cx="26" cy="9" rx="4" ry="6" />
                <ellipse cx="34" cy="17" rx="4" ry="6" />
                <path d="M8 30Q20 5 32 30Q35 40 20 36Q5 40 8 30" />
              </svg>
              PetsCare
            </Link>
            <Link className="site-account" href="/login">
              {mode === "local" ? "Локальный режим" : owner ? "Аккаунт" : "Войти"}
            </Link>
          </nav>
        </header>
        <main className="container site-main">{children}</main>
      </body>
    </html>
  );
}
