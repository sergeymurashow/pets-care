import { createClient, type Client, type Transaction } from "@libsql/client/web";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

type Parameter = string | number | null;

export interface Queryable {
  get<T>(sql: string, ...params: Parameter[]): Promise<T | undefined>;
  all<T>(sql: string, ...params: Parameter[]): Promise<T[]>;
  run(sql: string, ...params: Parameter[]): Promise<{ changes: number }>;
}

export interface Database extends Queryable {
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
}

const schemaVersion = 6;
const defaultSpecies = [
  ["cat", "Кошка", "кошка"], ["dog", "Собака", "собака"],
  ["rabbit", "Кролик", "кролик"], ["hamster", "Хомяк", "хомяк"],
  ["guinea-pig", "Морская свинка", "морская свинка"], ["bird", "Птица", "птица"],
  ["fish", "Рыба", "рыба"], ["turtle", "Черепаха", "черепаха"],
];
const seedSpecies = {
  sql: `INSERT INTO species(id,name,name_key) VALUES ${defaultSpecies.map(() => "(?,?,?)").join(",")}`,
  args: defaultSpecies.flat(),
};
const speciesColumns = `
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, name_key TEXT NOT NULL
`;
const speciesOwnership = `
  owner_email TEXT NOT NULL DEFAULT '', UNIQUE(owner_email,name_key)
`;
const ownershipSchema = [
  "CREATE INDEX pets_owner_email ON pets(owner_email)",
  `CREATE TABLE auth_tokens (
    token_hash TEXT PRIMARY KEY NOT NULL, email TEXT NOT NULL, expires_at INTEGER NOT NULL
  )`,
  "CREATE INDEX auth_tokens_expires_at ON auth_tokens(expires_at)",
  `CREATE TABLE auth_login_limits (
    email TEXT PRIMARY KEY NOT NULL, next_send_at INTEGER NOT NULL
  )`,
];

function localVersion(database: DatabaseSync) {
  return database.prepare("PRAGMA user_version").get()?.user_version;
}

function migrateSpecies(database: DatabaseSync) {
  if (localVersion(database) !== 4) return;

  // Renaming the replacement back to pets preserves the child tables' references.
  database.exec("PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;");
  if (localVersion(database) === 4) {
    database.exec(`CREATE TABLE species (${speciesColumns}, UNIQUE(name_key))`);
    database.prepare(seedSpecies.sql).run(...seedSpecies.args);
    database.exec(`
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

function migrateOwnership(database: DatabaseSync, legacyOwner: string | undefined) {
  if (localVersion(database) !== 5 && !legacyOwner) return;

  // Rebuild species to replace the global uniqueness constraint without changing pet references.
  database.exec("PRAGMA foreign_keys = OFF; BEGIN IMMEDIATE;");
  if (localVersion(database) === 5) {
    database.exec(`
      CREATE TABLE new_species (${speciesColumns}, ${speciesOwnership});
      ALTER TABLE pets ADD COLUMN owner_email TEXT NOT NULL DEFAULT 'local';
    `);
    database.prepare(`
      INSERT INTO new_species(id,name,name_key,owner_email)
      SELECT id,name,name_key,CASE WHEN id IN (${defaultSpecies.map(() => "?").join(",")})
        THEN '' ELSE 'local' END FROM species
    `).run(...defaultSpecies.map(([id]) => id));
    database.exec(`
      DROP TABLE species;
      ALTER TABLE new_species RENAME TO species;
      ${ownershipSchema.join(";\n")};
      PRAGMA user_version = ${schemaVersion};
    `);
    if (database.prepare("PRAGMA foreign_key_check").get()) {
      throw new Error("Invalid foreign key after migrating pet ownership");
    }
  }
  if (legacyOwner) {
    database.prepare("UPDATE species SET owner_email=? WHERE owner_email='local'").run(legacyOwner);
    database.prepare("UPDATE pets SET owner_email=? WHERE owner_email='local'").run(legacyOwner);
  }
  database.exec("COMMIT; PRAGMA foreign_keys = ON;");
}

function openLocalDatabase() {
  const legacyOwner = process.env.PETSCARE_LEGACY_OWNER_EMAIL?.trim().toLowerCase();
  if (legacyOwner && !/^[^\s@]+@[^\s@]+$/.test(legacyOwner)) {
    throw new Error("PETSCARE_LEGACY_OWNER_EMAIL must be an email address");
  }
  const database = new DatabaseSync(
    process.env.PETSCARE_DB || join(process.cwd(), "petscare.sqlite"),
  );
  try {
    if (Number(localVersion(database)) > schemaVersion) throw new Error("Unsupported local database version");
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
    if (localVersion(database) === 0) {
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
    if (localVersion(database) === 1) {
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
    if (localVersion(database) === 2) {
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
    if (localVersion(database) === 3) {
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
    migrateOwnership(database, legacyOwner);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

function localQueries(prepare: DatabaseSync["prepare"]): Queryable {
  return {
    async get<T>(sql: string, ...params: Parameter[]) {
      return prepare(sql).get(...params) as T | undefined;
    },
    async all<T>(sql: string, ...params: Parameter[]) {
      return prepare(sql).all(...params) as T[];
    },
    async run(sql, ...params) {
      return { changes: Number(prepare(sql).run(...params).changes) };
    },
  };
}

function localDatabase(): Database {
  const database = openLocalDatabase();
  const queries = localQueries(database.prepare.bind(database));
  let pending = Promise.resolve();

  function enqueue<T>(fn: () => Promise<T>) {
    const result = pending.then(fn);
    pending = result.then(() => undefined, () => undefined);
    return result;
  }

  return {
    get: (sql, ...params) => enqueue(() => queries.get(sql, ...params)),
    all: (sql, ...params) => enqueue(() => queries.all(sql, ...params)),
    run: (sql, ...params) => enqueue(() => queries.run(sql, ...params)),
    transaction<T>(fn: (tx: Queryable) => Promise<T>) {
      return enqueue(async () => {
        database.exec("BEGIN IMMEDIATE");
        let active = true;
        try {
          const result = await fn(localQueries((sql) => {
            if (!active) throw new Error("Transaction is closed");
            return database.prepare(sql);
          }));
          database.exec("COMMIT");
          return result;
        } catch (error) {
          if (database.isTransaction !== false) database.exec("ROLLBACK");
          throw error;
        } finally {
          active = false;
        }
      });
    },
  };
}

const freshTursoSchema = [
  "CREATE TABLE petscare_schema (version INTEGER NOT NULL)",
  `CREATE TABLE species (${speciesColumns}, ${speciesOwnership})`,
  seedSpecies,
  `CREATE TABLE pets (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, species_id TEXT NOT NULL REFERENCES species(id),
    birth TEXT NOT NULL, weight TEXT NOT NULL, food TEXT NOT NULL, walks TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0, owner_email TEXT NOT NULL
  )`,
  `CREATE TABLE plans (
    id TEXT PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets(id),
    task TEXT NOT NULL, slots TEXT NOT NULL, condition TEXT NOT NULL,
    dose TEXT NOT NULL, type TEXT NOT NULL, start TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL DEFAULT 'day' CHECK(unit IN ('once','day','week','month','year')),
    interval INTEGER NOT NULL DEFAULT 1 CHECK(interval BETWEEN 1 AND 365), end TEXT,
    notes TEXT NOT NULL DEFAULT '', archived INTEGER NOT NULL DEFAULT 0,
    parent_id TEXT REFERENCES plans(id),
    delay_minutes INTEGER NOT NULL DEFAULT 30 CHECK(delay_minutes BETWEEN 1 AND 1440)
  )`,
  `CREATE TABLE events (
    plan_id TEXT NOT NULL REFERENCES plans(id), day TEXT NOT NULL, slot TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('done','skipped')), completed_at TEXT,
    PRIMARY KEY(plan_id,day,slot)
  )`,
  `CREATE TABLE journal (
    id INTEGER PRIMARY KEY, pet_id TEXT NOT NULL REFERENCES pets(id), entry TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, archived INTEGER NOT NULL DEFAULT 0
  )`,
  ...ownershipSchema,
  { sql: "INSERT INTO petscare_schema(version) VALUES (?)", args: [schemaVersion] },
];

function remoteQueries(executor: Pick<Client, "execute">): Queryable {
  return {
    async get<T>(sql: string, ...params: Parameter[]) {
      const { rows } = await executor.execute({ sql, args: params });
      return rows[0] as T | undefined;
    },
    async all<T>(sql: string, ...params: Parameter[]) {
      const { rows } = await executor.execute({ sql, args: params });
      return rows as T[];
    },
    async run(sql, ...params) {
      const { rowsAffected } = await executor.execute({ sql, args: params });
      return { changes: rowsAffected };
    },
  };
}

async function remoteTransaction<T>(client: Client, fn: (tx: Transaction) => Promise<T>) {
  const tx = await client.transaction("write");
  try {
    const result = await fn(tx);
    await tx.commit();
    return result;
  } catch (error) {
    if (!tx.closed) await tx.rollback().catch(() => undefined);
    throw error;
  } finally {
    tx.close();
  }
}

async function tursoHasSchema(executor: Pick<Client, "execute">) {
  const { rows } = await executor.execute(
    "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='petscare_schema'",
  );
  if (!rows.length) return false;
  const versions = await executor.execute("SELECT version FROM petscare_schema");
  if (versions.rows.length !== 1 || versions.rows[0].version !== schemaVersion) {
    throw new Error("Unsupported Turso database version");
  }
  return true;
}

async function remoteDatabase(url: string, authToken: string): Promise<Database> {
  const client = createClient({ url, authToken });
  try {
    if (!(await tursoHasSchema(client))) {
      await remoteTransaction(client, async (tx) => {
        if (!(await tursoHasSchema(tx))) await tx.batch(freshTursoSchema);
      });
    }
    return {
      ...remoteQueries(client),
      transaction: (fn) => remoteTransaction(client, (tx) => fn(remoteQueries(tx))),
    };
  } catch (error) {
    client.close();
    throw error;
  }
}

export function isVercelDeployment() {
  return Boolean(
    process.env.VERCEL || process.env.VERCEL_ENV || process.env.VERCEL_TARGET_ENV ||
    process.env.VERCEL_URL || process.env.VERCEL_REGION || process.env.VERCEL_DEPLOYMENT_ID,
  );
}

export function requiresRemoteDatabase() {
  return isVercelDeployment() ||
    process.env.TURSO_DATABASE_URL !== undefined || process.env.TURSO_AUTH_TOKEN !== undefined;
}

async function initialize(): Promise<Database> {
  if (!requiresRemoteDatabase()) return localDatabase();

  const url = process.env.TURSO_DATABASE_URL?.trim();
  const token = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url || !token) throw new Error("TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required");
  return remoteDatabase(url, token);
}

let connection: Promise<Database> | undefined;

export async function db(): Promise<Database> {
  connection ??= initialize().catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}
