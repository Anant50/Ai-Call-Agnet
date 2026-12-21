import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import path from "node:path";

interface PendingRequest<T> {
  resolve: (value: T) => void;
  reject: (err: Error) => void;
}

/**
 * Persistent JSON-lines stdio worker bridge for local Python scripts (STT, Edge TTS).
 */
export class PythonJsonWorker<TRes extends Record<string, unknown>> {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private buffer = "";
  private pending = new Map<string, PendingRequest<TRes>>();

  constructor(
    private readonly scriptRelativePath: string,
    private readonly label: string
  ) {}

  ensureStarted(): Promise<void> {
    if (this.proc && !this.proc.killed && this.readyPromise) {
      return this.readyPromise;
    }

    const scriptPath = path.join(
      process.cwd(),
      "scripts",
      path.basename(this.scriptRelativePath)
    );
    this.proc = spawn("python", [scriptPath], {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    this.readyPromise = new Promise((resolve, reject) => {
      const proc = this.proc!;
      const timeout = setTimeout(() => {
        reject(new Error(`${this.label} worker timed out starting`));
      }, 30000);

      proc.stdout.on("data", (chunk: Buffer) => {
        this.buffer += chunk.toString("utf-8");
        const lines = this.buffer.split(/\r?\n/);
        this.buffer = lines.pop() ?? "";
        for (const raw of lines) {
          if (!raw.trim()) continue;
          try {
            const msg = JSON.parse(raw) as TRes & {
              ready?: boolean;
              id?: string;
              error?: string;
            };
            if (msg.ready) {
              clearTimeout(timeout);
              resolve();
              continue;
            }
            if (msg.id && this.pending.has(msg.id)) {
              const handler = this.pending.get(msg.id)!;
              this.pending.delete(msg.id);
              if (msg.error) {
                handler.reject(new Error(msg.error));
              } else {
                handler.resolve(msg);
              }
            }
          } catch {
            // Ignore non-JSON lines
          }
        }
      });

      proc.on("exit", () => {
        this.proc = null;
        this.readyPromise = null;
        for (const [, handler] of this.pending) {
          handler.reject(new Error(`${this.label} worker exited`));
        }
        this.pending.clear();
      });
    });

    return this.readyPromise;
  }

  async request(payload: Record<string, unknown>, timeoutMs = 25000): Promise<TRes> {
    await this.ensureStarted();
    if (!this.proc) throw new Error(`${this.label} worker unavailable`);
    const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${this.label} request timeout`));
      }, timeoutMs);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.proc!.stdin.write(JSON.stringify({ id, ...payload }) + "\n");
    });
  }
}
