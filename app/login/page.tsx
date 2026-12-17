import Link from "next/link";
export default function Login() {
  return (
    <>
      <Link className="back" href="/">
        ← Главная
      </Link>
      <h1>Вход</h1>
      <article>
        Общий гостевой профиль. Все, у кого есть доступ к приложению, могут
        читать и изменять записи.
        <Link className="primary" href="/">
          Войти как гость
        </Link>
      </article>
    </>
  );
}
