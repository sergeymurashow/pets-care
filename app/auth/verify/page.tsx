import { redirect } from "next/navigation";
import { authMode, isLoginToken } from "../../auth";

// Keep the token out of Referer while preserving Origin on the confirmation POST.
export const metadata = { referrer: "strict-origin", robots: { index: false, follow: false } } as const;

export default async function Verify({ searchParams }: PageProps<"/auth/verify">) {
  const { token } = await searchParams;
  if (authMode() !== "email") redirect("/login");
  if (!isLoginToken(token)) redirect("/login?status=invalid");

  return (
    <section className="auth-panel">
      <h1>Подтвердить вход</h1>
      <form className="panel" method="post" action="/auth/confirm">
        <input type="hidden" name="token" value={token} />
        <p>Если вы запросили вход в PetsCare, нажмите кнопку ниже.</p>
        <button className="primary">Войти</button>
      </form>
    </section>
  );
}
