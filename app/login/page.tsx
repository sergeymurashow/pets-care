import Link from "next/link";
import { authMode, currentOwner } from "../auth";

export default async function Login({ searchParams }: PageProps<"/login">) {
  const mode = authMode();
  const owner = await currentOwner();
  const { status } = await searchParams;

  return (
    <section className="auth-panel">
      <h1>{owner && mode === "email" ? "Аккаунт" : "Вход"}</h1>
      {mode === "local" ? (
        <div className="panel">
          <p>PetsCare работает с локальными данными.</p>
          <Link className="primary" href="/">На главную</Link>
        </div>
      ) : mode === "unavailable" ? (
        <div className="panel"><p role="alert">Вход пока недоступен.</p></div>
      ) : owner ? (
        <form className="panel" method="post" action="/auth/logout">
          <p>{owner}</p>
          <button className="primary">Выйти</button>
        </form>
      ) : (
        <form className="editor" method="post" action="/auth/request">
          {status === "sent" && <p role="status">Если адрес допущен к тестированию, получите письмо со ссылкой для входа.</p>}
          {status === "invalid" && <p role="alert">Ссылка недействительна или уже использована. Запросите новую.</p>}
          <label>
            Электронная почта
            <input type="email" name="email" autoComplete="email" maxLength={254} required />
          </label>
          <button className="primary">Получить ссылку для входа</button>
        </form>
      )}
    </section>
  );
}
