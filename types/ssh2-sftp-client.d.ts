declare module "ssh2-sftp-client" {
  import type { Readable, Writable } from "node:stream";

  export type ConnectOptions = {
    host: string;
    port?: number;
    username: string;
    password?: string;
    readyTimeout?: number;
  };

  export type FileInfo = {
    name: string;
    type: "d" | "-" | "l";
    size: number;
    modifyTime: number;
    rights?: {
      user: string;
      group: string;
      other: string;
    };
  };

  export type FileStats = {
    size: number;
    modifyTime: number;
    accessTime: number;
    isDirectory: boolean;
    isFile: boolean;
    isSymbolicLink: boolean;
  };

  export default class SftpClient {
    constructor(name?: string);
    connect(options: ConnectOptions): Promise<void>;
    end(): Promise<void>;
    cwd(): Promise<string>;
    list(path: string): Promise<FileInfo[]>;
    stat(path: string): Promise<FileStats>;
    exists(path: string): Promise<false | "d" | "-" | "l">;
    mkdir(path: string, recursive?: boolean): Promise<void>;
    delete(path: string): Promise<void>;
    rmdir(path: string, recursive?: boolean): Promise<void>;
    rename(from: string, to: string): Promise<void>;
    createReadStream(path: string): Readable;
    createWriteStream(path: string): Writable;
    on(event: string, listener: (...args: unknown[]) => void): this;
  }
}
