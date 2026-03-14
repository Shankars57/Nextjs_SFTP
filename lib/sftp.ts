import path from "node:path";
import type { Readable, Writable } from "node:stream";
import type SftpClient from "ssh2-sftp-client";

import { getConnectionPool } from "@/lib/connectionPool";
import type { SftpEntry } from "@/lib/types";

type SftpStat = Awaited<ReturnType<SftpClient["stat"]>>;

export async function getSftpClient(): Promise<SftpClient> {
  return getConnectionPool().getClient();
}

export async function listDirectory(remotePath: string): Promise<SftpEntry[]> {
  return getConnectionPool().withClient(async (client) => {
    const entries = await client.list(remotePath);

    return entries
      .map((entry) => ({
        name: entry.name,
        type: entry.type as SftpEntry["type"],
        size: entry.size,
        modifyTime: entry.modifyTime,
        rights: {
          user: entry.rights?.user ?? "",
          group: entry.rights?.group ?? "",
          other: entry.rights?.other ?? "",
        },
      }))
      .sort((left, right) => {
        if (left.type === right.type) {
          return left.name.localeCompare(right.name);
        }

        return left.type === "d" ? -1 : 1;
      });
  });
}

export async function createReadStream(remotePath: string): Promise<Readable> {
  return getConnectionPool().withClient(async (client) => client.createReadStream(remotePath) as Readable);
}

export async function createWriteStream(remotePath: string): Promise<Writable> {
  return getConnectionPool().withClient(async (client) => {
    const parentDirectory = path.posix.dirname(remotePath);

    if (parentDirectory && parentDirectory !== ".") {
      try {
        await client.mkdir(parentDirectory, true);
      } catch {
        // The directory may already exist.
      }
    }

    return client.createWriteStream(remotePath) as Writable;
  });
}

export async function deleteResource(remotePath: string): Promise<void> {
  await getConnectionPool().withClient(async (client) => {
    const resourceType = await client.exists(remotePath);

    if (!resourceType) {
      const missingError = new Error("Resource not found.") as NodeJS.ErrnoException;
      missingError.code = "NO_SUCH_FILE";
      throw missingError;
    }

    if (resourceType === "d") {
      await client.rmdir(remotePath, true);
      return;
    }

    await client.delete(remotePath);
  });
}

export async function renameResource(fromPath: string, toPath: string): Promise<void> {
  await getConnectionPool().withClient(async (client) => {
    const targetDirectory = path.posix.dirname(toPath);

    if (targetDirectory && targetDirectory !== ".") {
      try {
        await client.mkdir(targetDirectory, true);
      } catch {
        // Ignore existing directory errors.
      }
    }

    await client.rename(fromPath, toPath);
  });
}

export async function statResource(remotePath: string): Promise<SftpStat> {
  return getConnectionPool().withClient((client) => client.stat(remotePath));
}

export async function existsResource(remotePath: string): Promise<false | "d" | "-" | "l"> {
  return getConnectionPool().withClient((client) => client.exists(remotePath));
}
