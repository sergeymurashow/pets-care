# ACT — индекс Petscare

Обновление командой `python3 scripts/update_act.py`.
Поиск по индексу командой `python3 scripts/update_act.py --find 'savePlan'`.

## Маршруты

- `/` (page) — `app/page.tsx:30`
- `/archive` (page) — `app/archive/page.tsx:53`
- `/login` (page) — `app/login/page.tsx:2`
- `/pets` (page) — `app/pets/page.tsx:7`
- `/pets/[petId]` (page) — `app/pets/[petId]/page.tsx:7`
- `/pets/[petId]/edit` (page) — `app/pets/[petId]/edit/page.tsx:5`
- `/pets/[petId]/treatments/[planId]` (page) — `app/pets/[petId]/treatments/[planId]/page.tsx:6`
- `/pets/[petId]/treatments/[planId]/edit` (page) — `app/pets/[petId]/treatments/[planId]/edit/page.tsx:6`
- `/pets/[petId]/treatments/new` (page) — `app/pets/[petId]/treatments/new/page.tsx:5`
- `/pets/new` (page) — `app/pets/new/page.tsx:6`
- `/upcoming` (page) — `app/upcoming/page.tsx:5`

## Дерево файлов

- `AGENTS.md:1`
- `README.md:1`
- `app/`
  - `app/actions.ts:1`
  - `archive/`
    - `app/archive/page.tsx:1`
  - `app/archive-actions.ts:1`
  - `app/art.tsx:1`
  - `app/data.ts:1`
  - `app/db.ts:1`
  - `app/event-list.tsx:1`
  - `app/event.tsx:1`
  - `app/layout.tsx:1`
  - `login/`
    - `app/login/page.tsx:1`
  - `app/next-field.ts:1`
  - `app/notes.tsx:1`
  - `app/page.tsx:1`
  - `app/pet-actions.ts:1`
  - `app/pet-form.tsx:1`
  - `pets/`
    - `[petId]/`
      - `edit/`
        - `app/pets/[petId]/edit/page.tsx:1`
      - `app/pets/[petId]/page.tsx:1`
      - `treatments/`
        - `[planId]/`
          - `edit/`
            - `app/pets/[petId]/treatments/[planId]/edit/page.tsx:1`
          - `app/pets/[petId]/treatments/[planId]/page.tsx:1`
        - `new/`
          - `app/pets/[petId]/treatments/new/page.tsx:1`
    - `new/`
      - `app/pets/new/page.tsx:1`
    - `app/pets/page.tsx:1`
  - `app/plan-actions.ts:1`
  - `app/plan-form.tsx:1`
  - `app/schedule.ts:1`
  - `app/style.css:1`
  - `upcoming/`
    - `app/upcoming/page.tsx:1`
- `eslint.config.mjs:1`
- `next.config.ts:1`
- `package.json:1`
- `scripts/`
  - `scripts/update_act.py:1`
- `tasks/`
  - `tasks/_template.md:1`
- `tests/`
  - `tests/schedule.test.mjs:1`
- `tsconfig.json:1`

## Объявления верхнего уровня

Индексируются именованные объявления на отдельной строке и `export default`.

- `text` (function) — `app/actions.ts:6`
- `saveNotes` (server action) — `app/actions.ts:13`
- `addEntry` (server action) — `app/actions.ts:21`
- `markEvent` (server action) — `app/actions.ts:31`
- `Pet` (type) — `app/archive/page.tsx:12`
- `ArchivedPlan` (type) — `app/archive/page.tsx:13`
- `ArchivedEntry` (type) — `app/archive/page.tsx:14`
- `kinds` (const) — `app/archive/page.tsx:22`
- `DeleteConfirmation` (function) — `app/archive/page.tsx:29`
- `ArchivePage` (default function) — `app/archive/page.tsx:53`
- `refresh` (function) — `app/archive-actions.ts:7`
- `refreshAfterDeletion` (function) — `app/archive-actions.ts:16`
- `deleteInTransaction` (function) — `app/archive-actions.ts:23`
- `archivePet` (server action) — `app/archive-actions.ts:35`
- `restorePet` (server action) — `app/archive-actions.ts:44`
- `archivePlan` (server action) — `app/archive-actions.ts:52`
- `restorePlan` (server action) — `app/archive-actions.ts:61`
- `setJournalArchived` (server action) — `app/archive-actions.ts:69`
- `deleteArchivedPet` (server action) — `app/archive-actions.ts:81`
- `deleteArchivedPlan` (server action) — `app/archive-actions.ts:102`
- `deleteArchivedEntry` (server action) — `app/archive-actions.ts:133`
- `Pet` (function) — `app/art.tsx:1`
- `today` (function) — `app/data.ts:5`
- `Species` (type) — `app/data.ts:11`
- `PetRow` (type) — `app/data.ts:13`
- `Plan` (type) — `app/data.ts:24`
- `profile` (function) — `app/data.ts:48`
- `compareEvents` (function) — `app/data.ts:63`
- `getPlans` (function) — `app/data.ts:70`
- `getPets` (function) — `app/data.ts:115`
- `getSpecies` (function) — `app/data.ts:133`
- `parentOptions` (function) — `app/data.ts:140`
- `getPet` (function) — `app/data.ts:148`
- `journal` (function) — `app/data.ts:152`
- `connection` (let) — `app/db.ts:4`
- `migrateSpecies` (function) — `app/db.ts:6`
- `db` (function) — `app/db.ts:44`
- `eventStatus` (const) — `app/event-list.tsx:4`
- `EventList` (default function) — `app/event-list.tsx:10`
- `EventCard` (default function) — `app/event.tsx:6`
- `metadata` (const) — `app/layout.tsx:6`
- `RootLayout` (default function) — `app/layout.tsx:8`
- `Login` (default function) — `app/login/page.tsx:2`
- `focusNextField` (function) — `app/next-field.ts:3`
- `PetNotes` (function) — `app/notes.tsx:5`
- `HealthJournal` (function) — `app/notes.tsx:28`
- `statusOptions` (const) — `app/page.tsx:8`
- `eventStatus` (function) — `app/page.tsx:15`
- `saveEventFilters` (function) — `app/page.tsx:19`
- `Home` (default function) — `app/page.tsx:30`
- `savePet` (server action) — `app/pet-actions.ts:9`
- `PetFields` (type) — `app/pet-form.tsx:8`
- `PetForm` (function) — `app/pet-form.tsx:18`
- `EditPetPage` (default function) — `app/pets/[petId]/edit/page.tsx:5`
- `Profile` (default function) — `app/pets/[petId]/page.tsx:7`
- `EditTreatment` (default function) — `app/pets/[petId]/treatments/[planId]/edit/page.tsx:6`
- `Treatment` (default function) — `app/pets/[petId]/treatments/[planId]/page.tsx:6`
- `NewTreatment` (default function) — `app/pets/[petId]/treatments/new/page.tsx:5`
- `NewPetPage` (default function) — `app/pets/new/page.tsx:6`
- `Pets` (default function) — `app/pets/page.tsx:7`
- `units` (const) — `app/plan-actions.ts:10`
- `isDate` (function) — `app/plan-actions.ts:11`
- `fields` (const) — `app/plan-actions.ts:19`
- `PlanFormState` (type) — `app/plan-actions.ts:32`
- `savePlan` (server action) — `app/plan-actions.ts:37`
- `PlanForm` (function) — `app/plan-form.tsx:9`
- `planTypes` (const) — `app/schedule.ts:1`
- `Schedule` (type) — `app/schedule.ts:10`
- `dateLabel` (function) — `app/schedule.ts:17`
- `frequency` (function) — `app/schedule.ts:21`
- `nextDate` (function) — `app/schedule.ts:39`
- `Upcoming` (default function) — `app/upcoming/page.tsx:5`
- `eslintConfig` (const) — `eslint.config.mjs:5`
- `default` (default export) — `eslint.config.mjs:18`
- `default` (default export) — `next.config.ts:3`

## Таблицы SQLite

- `species` — `app/db.ts:13`
- `new_pets` — `app/db.ts:23`
- `pets` — `app/db.ts:54`
- `plans` — `app/db.ts:59`
- `events` — `app/db.ts:64`
- `journal` — `app/db.ts:69`
- `events` — `app/db.ts:112`
