# PetsCare

Установка зависимостей и запуск в режиме разработки

```sh
npm ci
npm run dev
```

Откройте [localhost:3000](http://localhost:3000).

- `npm run lint` — проверка кода.
- `npm run build` — сборка приложения.
- `npm start` — запуск готовой сборки.

## Локальная SQLite

Для запуска нужен Node.js 22.13+ со встроенным модулем `node:sqlite`.
При первом обращении к списку питомцев сервер создаёт `petscare.sqlite`
в корне проекта и добавляет двух питомцев с ежедневными планами.
Переменная `PETSCARE_DB` задаёт другой путь к файлу, например для тестов.

При локальном запуске без настроек входа у всех посетителей общий доступ
на чтение и запись. Используйте этот режим в доверенной сети. Для резервного
копирования остановите сервер и скопируйте файл базы.

Отметки действуют на день по времени Тбилиси.

## Закрытый Vercel Preview

1. Создайте отдельную пустую libSQL-базу Turso для Preview. Возьмите её URL
   и создайте токен с доступом на запись. При первом обращении приложение
   создаст таблицы и добавит общие виды питомцев. [Руководство Turso](https://docs.turso.tech/quickstart)
2. Подтвердите домен отправителя в Resend и создайте ключ для отправки писем.
   Для письма на адрес владельца аккаунта Resend можно использовать
   `onboarding@resend.dev`. [Настройка домена Resend](https://resend.com/docs/dashboard/domains/introduction), [ограничение тестового отправителя](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)
3. В настройках проекта Vercel выберите Node.js 22.x. Добавьте переменные
   ниже только в окружение **Preview** и включите автоматическую выдачу системных
   переменных. [Настройки окружения Vercel](https://vercel.com/docs/environment-variables), [системные переменные](https://vercel.com/docs/environment-variables/system-environment-variables)
4. В **Settings → Deployment Protection** включите **Vercel Authentication**
   с областью **Standard Protection**. Предоставьте тестировщикам доступ к
   закрытому развёртыванию в Vercel. [Защита развёртываний](https://vercel.com/docs/deployment-protection), [доступ к Preview](https://vercel.com/docs/deployments/sharing-deployments)
5. Отправьте ветку тестирования, например `preview`, в подключённый к Vercel
   Git-репозиторий. Ветка должна отличаться от **Production Branch**.
   Используйте для теста полученный URL Preview. Публичный Production-деплой
   требует отдельной настройки и защиты. [Окружения Vercel](https://vercel.com/docs/deployments/environments)

| Переменная | Значение |
| --- | --- |
| `TURSO_DATABASE_URL` | URL отдельной Preview-базы, например `libsql://petscare-preview-example.turso.io` |
| `TURSO_AUTH_TOKEN` | Токен для записи в Preview-базу |
| `PETSCARE_TEST_EMAILS` | Допущенные адреса через запятую, например `first@example.com,second@example.com` |
| `PETSCARE_SESSION_SECRET` | Случайное значение длиной от 32 байт. Сгенерируйте командой `openssl rand -hex 32` |
| `RESEND_API_KEY` | Ключ Resend для отправки писем |
| `PETSCARE_EMAIL_FROM` | Адрес отправителя на подтверждённом домене |
| `PETSCARE_APP_URL` | Необязательный канонический HTTPS-адрес Preview без пути, например `https://preview.example.com`. По умолчанию используется `https://` + `VERCEL_URL` |

Откройте `/login` по каноническому адресу Preview. Для входа введите адрес
из списка, откройте `/auth/verify` по ссылке из письма в течение 15 минут
и подтвердите вход. Подтверждение погашает одноразовую ссылку, устанавливает
cookie `__Host-petscare_session` на семь дней (`Secure`, `HttpOnly`,
`SameSite=Lax`) и перенаправляет на `/`. Выход удаляет cookie и возвращает
на `/login`. Запросы к страницам с данными без действующей сессии тоже
перенаправляются на `/login`. При неполной конфигурации вход недоступен.

Каждый тестировщик начинает с пустого списка питомцев и видит данные только
своей учётной записи.
