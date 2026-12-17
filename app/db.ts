import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

let connection: DatabaseSync | undefined;

function migrateSpecies(database: DatabaseSync) {
  if (database.prepare("PRAGMA user_version").get()?.user_version !== 4) return;

  // Renaming the replacement back to pets preserves the child tables' references.
  database.exec("PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;");
  if (database.prepare("PRAGMA user_version").get()?.user_version === 4) {
    database.exec(`
      CREATE TABLE species (
        id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL,
        name_key TEXT NOT NULL UNIQUE
      );
      INSERT INTO species(id, name, name_key) VALUES
        ('cat','Кошка','кошка'), ('dog','Собака','собака'),
        ('rabbit','Кролик','кролик'), ('hamster','Хомяк','хомяк'),
        ('guinea-pig','Морская свинка','морская свинка'),
        ('bird','Птица','птица'), ('fish','Рыба','рыба'),
        ('turtle','Черепаха','черепаха');
      CREATE TABLE new_pets (
        id TEXT PRIMARY KEY, name TEXT NOT NULL,
        species_id TEXT NOT NULL REFERENCES species(id),
        birth TEXT NOT NULL, weight TEXT NOT NULL, food TEXT NOT NULL,
        walks TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
        archived INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO new_pets(id,name,species_id,birth,weight,food,walks,notes,archived)
        SELECT id,name,CASE WHEN dog=0 THEN 'cat' ELSE 'dog' END,
          birth,weight,food,walks,notes,archived FROM pets;
      DROP TABLE pets;
      ALTER TABLE new_pets RENAME TO pets;
      PRAGMA user_version = 5;
    `);
    if (database.prepare("PRAGMA foreign_key_check").get()) {
      throw new Error("Invalid foreign key after migrating pet species");
    }
  }
  database.exec("COMMIT; PRAGMA foreign_keys = ON;");
}

export function db() {
  if (connection) return connection;
  const database = new DatabaseSync(
    process.env.PETSCARE_DB || join(process.cwd(), "petscare.sqlite"),
  );
  try {
    database.exec(`
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS pets (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, dog INTEGER NOT NULL,
        birth TEXT NOT NULL, weight TEXT NOT NULL, food TEXT NOT NULL,
        walks TEXT NOT NULL, notes TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS plans (
        id TEXT PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets(id),
        task TEXT NOT NULL, time TEXT NOT NULL, condition TEXT NOT NULL,
        dose TEXT NOT NULL, type TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS events (
        plan_id TEXT NOT NULL REFERENCES plans(id), day TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('done','skipped')),
        PRIMARY KEY(plan_id, day)
      );
      CREATE TABLE IF NOT EXISTS journal (
        id INTEGER PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets(id),
        entry TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    if (database.prepare("PRAGMA user_version").get()?.user_version === 0) {
      database.exec(`
        INSERT INTO pets(id,name,dog,birth,weight,food,walks) VALUES
          ('1','Боня',1,'2022-05-12','12 кг','Сухой корм · 120 г','08:00 и 19:00'),
          ('2','Луна',0,'2024-09-03','4 кг','Влажный корм · 85 г','Нет');
        INSERT INTO plans VALUES
          ('1','1','Дать витамин','09:00','После еды','1 таблетка','Таблетки'),
          ('2','2','Обработать глаза','18:30','До кормления','По плану врача','Процедура');
        PRAGMA user_version = 1;
      `);
    }
    if (database.prepare("PRAGMA user_version").get()?.user_version === 1) {
      database.exec(`
        ALTER TABLE plans ADD COLUMN start TEXT NOT NULL DEFAULT '';
        ALTER TABLE plans ADD COLUMN unit TEXT NOT NULL DEFAULT 'day' CHECK(unit IN ('once','day','week','month','year'));
        ALTER TABLE plans ADD COLUMN interval INTEGER NOT NULL DEFAULT 1 CHECK(interval BETWEEN 1 AND 365);
        ALTER TABLE plans ADD COLUMN end TEXT;
        ALTER TABLE plans ADD COLUMN notes TEXT NOT NULL DEFAULT '';
        UPDATE plans SET start=COALESCE((SELECT min(day) FROM events WHERE plan_id=plans.id),date('now','+4 hours'));
        PRAGMA user_version = 2;
      `);
    }
    if (database.prepare("PRAGMA user_version").get()?.user_version === 2) {
      database.exec(`
        ALTER TABLE pets ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE plans ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE journal ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE plans ADD COLUMN parent_id TEXT REFERENCES plans(id);
        ALTER TABLE plans ADD COLUMN delay_minutes INTEGER NOT NULL DEFAULT 30 CHECK(delay_minutes BETWEEN 1 AND 1440);
        ALTER TABLE events ADD COLUMN completed_at TEXT;
        PRAGMA user_version = 3;
      `);
    }
    if (database.prepare("PRAGMA user_version").get()?.user_version === 3) {
      database.exec(`
        ALTER TABLE plans RENAME COLUMN time TO slots;
        UPDATE plans SET slots=json_array(json_object('id','initial','time',slots));
        ALTER TABLE events RENAME TO previous_events;
        CREATE TABLE events (
          plan_id TEXT NOT NULL REFERENCES plans(id), day TEXT NOT NULL,
          slot TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('done','skipped')),
          completed_at TEXT, PRIMARY KEY(plan_id,day,slot)
        );
        INSERT INTO events SELECT plan_id,day,'initial',status,completed_at FROM previous_events;
        DROP TABLE previous_events;
        PRAGMA user_version=4;
      `);
    }
    database.exec("COMMIT");
    migrateSpecies(database);
    connection = database;
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}
