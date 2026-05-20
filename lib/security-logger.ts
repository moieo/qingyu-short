import { appendFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import { join } from "path";

const LOG_DIR = process.env.SECURITY_LOG_DIR || "logs/security";

let dirEnsured = false;

async function ensureDir() {
  if (dirEnsured) return;
  if (!existsSync(LOG_DIR)) {
    await mkdir(LOG_DIR, { recursive: true });
  }
  dirEnsured = true;
}

function getLogPath(date?: Date): string {
  const d = date || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return join(LOG_DIR, `security-${y}-${m}-${day}.log`);
}

export interface SecurityLogEntry {
  "@timestamp": string;
  event: {
    action: "access" | "api" | "login" | "logout";
    category: string[];
  };
  source: {
    ip: string;
  };
  http: {
    request: {
      method: string;
      path: string;
      referer?: string;
    };
  };
  url: {
    full: string;
    path: string;
  };
  user?: {
    id?: string;
    session?: string;
  };
  user_agent?: {
    original?: string;
  };
  server: {
    domain: string;
  };
  observer: {
    product: string;
    version: string;
  };
  log: {
    level: string;
    logger: string;
  };
}

export async function writeSecurityLog(entry: SecurityLogEntry): Promise<void> {
  await ensureDir();
  const line = JSON.stringify(entry) + "\n";
  await appendFile(getLogPath(), line, "utf-8");
}
