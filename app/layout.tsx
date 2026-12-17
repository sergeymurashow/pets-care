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
        <main>
          <header>
            <Link href="/">
              <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
                <ellipse cx="6" cy="17" rx="4" ry="6" />
                <ellipse cx="15" cy="9" rx="4" ry="6" />
                <ellipse cx="26" cy="9" rx="4" ry="6" />
                <ellipse cx="34" cy="17" rx="4" ry="6" />
                <path d="M8 30Q20 5 32 30Q35 40 20 36Q5 40 8 30" />
              </svg>
              PetsCare
            </Link>
            <Link href="/login">{mode === "local" ? "Локальный режим" : owner ? "Аккаунт" : "Войти"}</Link>
          </header>
          {children}
        </main>
      </body>
    </html>
  );
}
