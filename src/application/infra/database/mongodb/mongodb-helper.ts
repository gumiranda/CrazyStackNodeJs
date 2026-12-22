import { AsyncLocalStorage } from "async_hooks";
import { MongoClient, ClientSession, Collection } from "mongodb";

/** Session of the transaction running in the current async flow (one per request). */
const transactionSession = new AsyncLocalStorage<ClientSession>();

export const MongoHelper = {
  client: null as unknown as MongoClient | any,
  uri: null as unknown as string,
  session: null as unknown as any,
  transactional: null as boolean | null,
  async connect(connectionUrl: string) {
    this.uri = connectionUrl;
    this.transactional = null;
    this.client = await MongoClient.connect(connectionUrl, {
      retryReads: true,
      retryWrites: true,
    });
    return this?.client?.connect?.();
  },
  async disconnect() {
    if (this?.client) {
      await this.endSession();
      await this.client.close();
      this.client = null;
    }
  },
  async getCollection(name: string): Promise<Collection> {
    if (!this.client) {
      await this.connect(this.uri);
    }
    return this?.client?.db?.()?.collection?.(name);
  },
  mapPassword(collection: any): any {
    return { ...collection, password: null };
  },
  mapCollectionPassword(collection: any[]): any[] {
    return collection?.map?.((coll) => MongoHelper.mapPassword(coll));
  },
  async startSession() {
    const session = await this?.client?.startSession?.();
    this.session = session;
    return session;
  },
  async getSession() {
    return transactionSession.getStore() ?? this.session;
  },
  async endSession() {
    if (this.session) {
      await this.session.endSession();
    }
    this.session = null;
  },
  /** MongoDB only has transactions on a replica set or sharded cluster. */
  async supportsTransactions(): Promise<boolean> {
    if (this.transactional === null) {
      const hello = await this.client.db().admin().command({ hello: 1 });
      this.transactional = !!hello.setName || hello.msg === "isdbgrid";
    }
    return this.transactional as boolean;
  },
  async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    if (transactionSession.getStore()) {
      return work();
    }
    if (!this.client) {
      await this.connect(this.uri);
    }
    if (!(await this.supportsTransactions())) {
      // Only reachable outside production: start() refuses a standalone MongoDB.
      return work();
    }
    return this.client.withSession((session: ClientSession) =>
      session.withTransaction(() => transactionSession.run(session, work))
    );
  },
};
