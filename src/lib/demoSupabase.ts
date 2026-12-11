import { createInitialDemoDb, DEMO_ACCOUNTS, type DemoAccount, type DemoDatabase } from './demoData';

const DB_STORAGE_KEY = 'clubehub_demo_db_v1';
const SESSION_STORAGE_KEY = 'clubehub_demo_session_v1';

interface DemoUser {
  id: string;
  email: string;
  user_metadata: {
    nome?: string;
    telefone?: string;
  };
}

interface DemoSession {
  user: DemoUser;
  access_token: string;
}

type AuthListener = (event: string, session: DemoSession | null) => void;

const authListeners = new Set<AuthListener>();
let memoryDb: DemoDatabase | null = null;
let memorySession: DemoSession | null = null;
const memoryUploads = new Map<string, string>();

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function loadDb(): DemoDatabase {
  if (memoryDb) return memoryDb;

  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        memoryDb = JSON.parse(raw) as DemoDatabase;
        return memoryDb;
      }
    } catch {
      // Fallback to fresh seed
    }
  }

  memoryDb = createInitialDemoDb();
  persistDb(memoryDb);
  return memoryDb;
}

function persistDb(db: DemoDatabase): void {
  memoryDb = db;
  if (isBrowser()) {
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function loadDemoSession(): DemoSession | null {
  if (memorySession) return memorySession;
  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        memorySession = JSON.parse(raw) as DemoSession;
        return memorySession;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function saveDemoSession(session: DemoSession | null): void {
  memorySession = session;
  if (isBrowser()) {
    try {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

function notifyAuth(event: string, session: DemoSession | null): void {
  authListeners.forEach((cb) => {
    try {
      cb(event, session);
    } catch (err) {
      console.error('[demoSupabase] Listener error:', err);
    }
  });
}

export function isDemoAccountEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return DEMO_ACCOUNTS.some((acc) => acc.email.toLowerCase() === normalized);
}

export function resetDemoData(): void {
  const fresh = createInitialDemoDb();
  persistDb(fresh);
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function enrichRow(table: keyof DemoDatabase, row: Record<string, any>, selectStr: string, db: DemoDatabase) {
  const clone: Record<string, any> = { ...row };

  if (selectStr.includes('expositores(') || selectStr.includes('expositores (')) {
    const exp = db.expositores.find((e) => e.id === row.expositor_id);
    clone.expositores = exp ? { nome: exp.nome } : null;
  }

  if (selectStr.includes('categorias(') || selectStr.includes('categorias (')) {
    const cat = db.categorias.find((c) => c.id === row.categoria_id);
    clone.categorias = cat ? { nome: cat.nome } : null;
  }

  if (selectStr.includes('profiles(') || selectStr.includes('profiles (')) {
    const prof = db.profiles.find((p) => p.id === row.usuario_id);
    clone.profiles = prof ? { nome: prof.nome } : null;
  }

  if (selectStr.includes('produtos(') || selectStr.includes('produtos (')) {
    const prod = db.produtos.find((p) => p.id === row.produto_id);
    clone.produtos = prod ? { nome: prod.nome, imagem_url: prod.imagem_url } : null;
  }

  return clone;
}

class DemoQueryBuilder {
  private table: keyof DemoDatabase;
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private selectStr = '*';
  private selectOpts: { count?: string; head?: boolean } = {};
  private filters: Array<(row: Record<string, any>) => boolean> = [];
  private orders: Array<{ col: string; ascending: boolean }> = [];
  private limitCount: number | null = null;
  private singleMode = false;
  private payload: any = null;
  private upsertOpts: { onConflict?: string } = {};

  constructor(table: keyof DemoDatabase) {
    this.table = table;
  }

  select(columns = '*', opts?: { count?: string; head?: boolean }) {
    if (this.op === 'select') {
      this.selectStr = columns;
      if (opts) this.selectOpts = opts;
    } else {
      this.selectStr = columns;
    }
    return this;
  }

  insert(values: Record<string, any> | Record<string, any>[]) {
    this.op = 'insert';
    this.payload = Array.isArray(values) ? values : [values];
    return this;
  }

  update(values: Record<string, any>) {
    this.op = 'update';
    this.payload = values;
    return this;
  }

  upsert(values: Record<string, any> | Record<string, any>[], opts?: { onConflict?: string }) {
    this.op = 'upsert';
    this.payload = Array.isArray(values) ? values : [values];
    if (opts) this.upsertOpts = opts;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  order(column: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col: column, ascending: opts?.ascending ?? true });
    return this;
  }

  limit(n: number) {
    this.limitCount = n;
    return this;
  }

  single() {
    this.singleMode = true;
    return this;
  }

  private execute() {
    const db = loadDb();
    const rows = db[this.table] ?? [];

    if (this.op === 'select') {
      let result = rows.filter((row) => this.filters.every((fn) => fn(row)));
      const totalCount = result.length;

      if (this.orders.length > 0) {
        result = [...result].sort((a, b) => {
          for (const { col, ascending } of this.orders) {
            const va = a[col];
            const vb = b[col];
            if (va === vb) continue;
            if (va == null) return 1;
            if (vb == null) return -1;
            const cmp =
              typeof va === 'number' && typeof vb === 'number'
                ? va - vb
                : String(va).localeCompare(String(vb));
            return ascending ? cmp : -cmp;
          }
          return 0;
        });
      }

      if (this.limitCount !== null) {
        result = result.slice(0, this.limitCount);
      }

      if (this.selectOpts.head) {
        return { data: null, count: totalCount, error: null };
      }

      const enriched = result.map((r) => enrichRow(this.table, r, this.selectStr, db));

      if (this.singleMode) {
        if (enriched.length === 0) {
          return {
            data: null,
            error: { code: 'PGRST116', message: 'Nenhum registro encontrado.' },
          };
        }
        return { data: enriched[0], error: null };
      }

      return { data: enriched, count: totalCount, error: null };
    }

    if (this.op === 'insert') {
      const inserted = (this.payload as Record<string, any>[]).map((item) => ({
        id: item.id ?? makeUuid(),
        created_at: item.created_at ?? new Date().toISOString(),
        ...item,
      }));
      db[this.table] = [...rows, ...inserted];
      persistDb(db);
      return {
        data: this.singleMode ? inserted[0] : inserted,
        error: null,
      };
    }

    if (this.op === 'update') {
      const updated: any[] = [];
      db[this.table] = rows.map((row) => {
        if (this.filters.every((fn) => fn(row))) {
          const next = { ...row, ...this.payload };
          updated.push(next);
          return next;
        }
        return row;
      });
      persistDb(db);
      return {
        data: this.singleMode ? updated[0] ?? null : updated,
        error: null,
      };
    }

    if (this.op === 'upsert') {
      const conflictCol = this.upsertOpts.onConflict ?? 'id';
      const nextRows = [...rows];
      const affected: any[] = [];

      for (const item of this.payload as Record<string, any>[]) {
        const keyVal = item[conflictCol];
        const idx = keyVal !== undefined ? nextRows.findIndex((r) => r[conflictCol] === keyVal) : -1;
        if (idx >= 0) {
          nextRows[idx] = { ...nextRows[idx], ...item };
          affected.push(nextRows[idx]);
        } else {
          const created = {
            id: item.id ?? makeUuid(),
            created_at: item.created_at ?? new Date().toISOString(),
            ...item,
          };
          nextRows.push(created);
          affected.push(created);
        }
      }

      db[this.table] = nextRows;
      persistDb(db);
      return {
        data: this.singleMode ? affected[0] : affected,
        error: null,
      };
    }

    if (this.op === 'delete') {
      const remaining = rows.filter((row) => !this.filters.every((fn) => fn(row)));
      db[this.table] = remaining;
      persistDb(db);
      return { data: null, error: null };
    }

    return { data: null, error: null };
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ) {
    return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
  }
}

function buildSessionFromAccount(acc: DemoAccount): DemoSession {
  return {
    access_token: `demo-token-${acc.id}`,
    user: {
      id: acc.id,
      email: acc.email,
      user_metadata: {
        nome: acc.nome,
        telefone: acc.telefone,
      },
    },
  };
}

export const demoSupabase = {
  from(table: string) {
    return new DemoQueryBuilder(table as keyof DemoDatabase);
  },

  auth: {
    async getSession() {
      const session = loadDemoSession();
      return { data: { session }, error: null };
    },

    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const normalized = email.trim().toLowerCase();
      const account = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === normalized);

      if (!account || password !== account.password) {
        return {
          data: { user: null, session: null },
          error: { message: 'Invalid login credentials' },
        };
      }

      const session = buildSessionFromAccount(account);
      saveDemoSession(session);
      notifyAuth('SIGNED_IN', session);
      return { data: { user: session.user, session }, error: null };
    },

    async signUp({
      email,
      password,
      options,
    }: {
      email: string;
      password: string;
      options?: { data?: { nome?: string; telefone?: string } };
    }) {
      const db = loadDb();
      const normalized = email.trim().toLowerCase();
      const exists = db.profiles.some((p) => p.email?.toLowerCase() === normalized);
      if (exists) {
        return {
          data: { user: null, session: null },
          error: { message: 'User already registered' },
        };
      }

      const id = makeUuid();
      const user: DemoUser = {
        id,
        email: normalized,
        user_metadata: {
          nome: options?.data?.nome ?? normalized.split('@')[0],
          telefone: options?.data?.telefone ?? '',
        },
      };
      const session: DemoSession = {
        access_token: `demo-token-${id}`,
        user,
      };
      saveDemoSession(session);
      notifyAuth('SIGNED_IN', session);
      return { data: { user, session }, error: null };
    },

    async signOut() {
      saveDemoSession(null);
      notifyAuth('SIGNED_OUT', null);
      return { error: null };
    },

    async updateUser(attrs: { email?: string; password?: string; data?: Record<string, any> }) {
      const session = loadDemoSession();
      if (!session) {
        return { data: { user: null }, error: { message: 'Usuário não autenticado.' } };
      }

      const updatedUser: DemoUser = {
        ...session.user,
        email: attrs.email ?? session.user.email,
        user_metadata: {
          ...session.user.user_metadata,
          ...(attrs.data ?? {}),
        },
      };
      const nextSession: DemoSession = { ...session, user: updatedUser };
      saveDemoSession(nextSession);
      notifyAuth('USER_UPDATED', nextSession);
      return { data: { user: updatedUser }, error: null };
    },

    onAuthStateChange(callback: AuthListener) {
      authListeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              authListeners.delete(callback);
            },
          },
        },
      };
    },
  },

  storage: {
    from(bucket: string) {
      return {
        async upload(fileName: string, file: File) {
          const url = typeof URL !== 'undefined' ? URL.createObjectURL(file) : '';
          memoryUploads.set(`${bucket}/${fileName}`, url);
          return { data: { path: fileName }, error: null };
        },
        getPublicUrl(fileName: string) {
          const publicUrl = memoryUploads.get(`${bucket}/${fileName}`) || '';
          return { data: { publicUrl } };
        },
        async remove(paths: string[]) {
          paths.forEach((p) => memoryUploads.delete(`${bucket}/${p}`));
          return { data: [], error: null };
        },
      };
    },
  },
};
