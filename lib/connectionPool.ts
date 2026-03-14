import process from "node:process";
import SftpClient from "ssh2-sftp-client";

type ConnectionConfig = {
  host: string;
  port: number;
  username: string;
  password: string;
  readyTimeout: number;
};

type RuntimeMode = "development" | "production";

const RECONNECTABLE_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "ERR_NOT_CONNECTED",
  "ERR_GENERIC_CLIENT",
]);

class SftpConnectionPool {
  private client: SftpClient | null = null;
  private connectPromise: Promise<SftpClient> | null = null;

  constructor(private readonly config: ConnectionConfig) {
    this.registerShutdownHooks();
  }

  async getClient(): Promise<SftpClient> {
    if (this.client && (await this.isHealthy(this.client))) {
      return this.client;
    }

    if (this.client) {
      await this.destroyClient(this.client);
      this.client = null;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = this.connect();

    try {
      return await this.connectPromise;
    } finally {
      this.connectPromise = null;
    }
  }

  async withClient<T>(operation: (client: SftpClient) => Promise<T>): Promise<T> {
    let client = await this.getClient();

    try {
      return await operation(client);
    } catch (error) {
      if (!this.shouldReconnect(error)) {
        throw error;
      }

      await this.invalidate(client);
      client = await this.getClient();
      return operation(client);
    }
  }

  async close(): Promise<void> {
    if (!this.client) {
      return;
    }

    const clientToClose = this.client;
    this.client = null;
    await this.destroyClient(clientToClose);
  }

  private async connect(): Promise<SftpClient> {
    const client = new SftpClient("sftp-web-client");

    client.on("close", () => {
      if (this.client === client) {
        this.client = null;
      }
    });

    client.on("end", () => {
      if (this.client === client) {
        this.client = null;
      }
    });

    client.on("error", () => {
      if (this.client === client) {
        this.client = null;
      }
    });

    await client.connect(this.config);
    this.client = client;

    return client;
  }

  private async invalidate(client: SftpClient): Promise<void> {
    if (this.client === client) {
      this.client = null;
    }

    await this.destroyClient(client);
  }

  private async isHealthy(client: SftpClient): Promise<boolean> {
    try {
      await client.cwd();
      return true;
    } catch {
      return false;
    }
  }

  private shouldReconnect(error: unknown): boolean {
    const code = (error as NodeJS.ErrnoException | undefined)?.code;
    return Boolean(code && RECONNECTABLE_CODES.has(code));
  }

  private async destroyClient(client: SftpClient): Promise<void> {
    try {
      await client.end();
    } catch {
      // Ignore teardown noise during shutdown or reconnects.
    }
  }

  private registerShutdownHooks(): void {
    if ((globalThis as typeof globalThis & { __sftpSignalsBound?: boolean }).__sftpSignalsBound) {
      return;
    }

    (globalThis as typeof globalThis & { __sftpSignalsBound?: boolean }).__sftpSignalsBound = true;

    const shutdown = async () => {
      await this.close();
    };

    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
    process.once("beforeExit", () => void shutdown());
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __sftpConnectionPool__: SftpConnectionPool | undefined;
}

function getConfig(): ConnectionConfig {
  const runtimeMode: RuntimeMode = process.env.NODE_ENV === "development" ? "development" : "production";
  const defaultHost = runtimeMode === "development" ? "127.0.0.1" : "sftp";
  const defaultPort = runtimeMode === "development" ? "2222" : "22";

  const host = process.env.SFTP_HOST ?? defaultHost;
  const username = process.env.SFTP_USER ?? "testuser";
  const password = process.env.SFTP_PASSWORD ?? "testpass";
  const port = Number(process.env.SFTP_PORT ?? defaultPort);

  if (!Number.isFinite(port) || port <= 0) {
    throw new Error("The configured SFTP port is invalid.");
  }

  return {
    host,
    port,
    username,
    password,
    readyTimeout: 20_000,
  };
}

export function getConnectionPool(): SftpConnectionPool {
  if (!globalThis.__sftpConnectionPool__) {
    globalThis.__sftpConnectionPool__ = new SftpConnectionPool(getConfig());
  }

  return globalThis.__sftpConnectionPool__;
}
