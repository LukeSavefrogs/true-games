import type { Client, InValue, Transaction } from '@libsql/client';
import {
  CompiledQuery,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
  type DatabaseConnection,
  type Dialect,
  type Driver,
  type Kysely,
  type QueryResult,
} from 'kysely';

/**
 * Dialetto Kysely per libSQL (Turso o file SQLite locale), basato sul client
 * ufficiale `@libsql/client`. Le query sono quelle di SQLite.
 */
export class LibsqlDialect implements Dialect {
  constructor(private readonly client: Client) {}

  createAdapter() {
    return new SqliteAdapter();
  }
  createDriver(): Driver {
    return new LibsqlDriver(this.client);
  }
  createIntrospector(db: Kysely<any>) {
    return new SqliteIntrospector(db);
  }
  createQueryCompiler() {
    return new SqliteQueryCompiler();
  }
}

class LibsqlDriver implements Driver {
  constructor(private readonly client: Client) {}

  async init() {}
  async acquireConnection(): Promise<DatabaseConnection> {
    return new LibsqlConnection(this.client);
  }
  async beginTransaction(conn: DatabaseConnection) {
    await (conn as LibsqlConnection).begin();
  }
  async commitTransaction(conn: DatabaseConnection) {
    await (conn as LibsqlConnection).commit();
  }
  async rollbackTransaction(conn: DatabaseConnection) {
    await (conn as LibsqlConnection).rollback();
  }
  async releaseConnection() {}
  async destroy() {
    this.client.close();
  }
}

class LibsqlConnection implements DatabaseConnection {
  /** Transazione in corso: le query passano da lì finché non si chiude. */
  private tx: Transaction | null = null;

  constructor(private readonly client: Client) {}

  async executeQuery<R>(query: CompiledQuery): Promise<QueryResult<R>> {
    const target = this.tx ?? this.client;
    const res = await target.execute({ sql: query.sql, args: query.parameters as InValue[] });
    return {
      rows: res.rows.map((row) => Object.fromEntries(res.columns.map((c, i) => [c, row[i]]))) as R[],
      numAffectedRows: BigInt(res.rowsAffected),
      insertId: res.lastInsertRowid,
    };
  }

  // eslint-disable-next-line require-yield
  async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
    throw new Error('Streaming non supportato con libSQL');
  }

  async begin() {
    this.tx = await this.client.transaction('write');
  }
  async commit() {
    await this.tx?.commit();
    this.tx = null;
  }
  async rollback() {
    await this.tx?.rollback();
    this.tx = null;
  }
}
