import path from "path";

type Searcher = {
  search(ip: string): { region: string; ioCount: number; took: number };
  close(): void;
};

const DB_DIR = path.join(process.cwd(), "database");

let v4db: Searcher | null = null;
let v6db: Searcher | null = null;

/** 判断是否为内网/保留地址 */
function isPrivateIP(ip: string): boolean {
  if (!ip || ip === "unknown" || ip === "redirect") return true;

  // IPv6 内网
  if (ip.includes(":")) {
    // ::1 回环, fc00::/7 唯一本地地址, fe80::/10 链路本地地址
    if (ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80"))
      return true;
    return false;
  }

  // IPv4 内网
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4) return true;

  const first = parts[0];
  // 10.0.0.0/8, 127.0.0.0/8 (回环)
  if (first === 10 || first === 127) return true;
  // 172.16.0.0/12
  if (first === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  // 192.168.0.0/16
  if (first === 192 && parts[1] === 168) return true;
  // 169.254.0.0/16 (链路本地)
  if (first === 169 && parts[1] === 254) return true;
  // 100.64.0.0/10 (CGNAT)
  if (first === 100 && parts[1] >= 64 && parts[1] <= 127) return true;

  return false;
}

function getSearcher(ip: string): Searcher | null {
  const isV6 = ip.includes(":");
  if (isV6 && v6db) return v6db;
  if (!isV6 && v4db) return v4db;

  let Ip2Region: new (p: string) => Searcher;
  try {
    const mod = eval('require')("ts-ip2region2/dist/index");
    Ip2Region = mod.Ip2Region || mod.default;
  } catch {
    return null;
  }

  try {
    const searcher = new Ip2Region(
      path.join(DB_DIR, isV6 ? "ip2region_v6.xdb" : "ip2region_v4.xdb")
    );
    if (isV6) v6db = searcher;
    else v4db = searcher;
    return searcher;
  } catch {
    return null;
  }
}

function parseRegion(raw: string) {
  const parts = raw.split("|");
  return {
    country: parts[0] || "",
    province: parts[1] || "",
    city: parts[2] || "",
  };
}

function search(ip: string): { country: string; province: string; city: string } | null {
  // 内网地址直接返回空
  if (isPrivateIP(ip)) return null;

  const searcher = getSearcher(ip);
  if (!searcher) return null;
  try {
    const result = searcher.search(ip);
    const parsed = parseRegion(result.region);
    // 数据库返回的保留地址也视为内网
    if (parsed.country === "Reserved" || parsed.country === "0" || !parsed.country) return null;
    return parsed;
  } catch {
    return null;
  }
}

function formatChinaLocation(province: string, city: string): string {
  const joined = `${province}${city}`;
  if (joined.includes("香港")) return "中国香港";
  if (joined.includes("澳门")) return "中国澳门";
  if (joined.includes("台湾")) return "中国台湾";
  const p = province === "0" ? "" : province;
  const c = city === "0" ? "" : city;
  if (p && c && c !== p) return `${p} ${c}`;
  if (p) return p;
  if (c) return c;
  return "中国";
}

function matchChinaRegion(country: string, province: string, city: string): string | null {
  const joined = `${country}${province}${city}`;
  if (joined.includes("香港")) return "中国香港";
  if (joined.includes("澳门")) return "中国澳门";
  if (joined.includes("台湾")) return "中国台湾";
  return null;
}

export function ip2location(ip: string): string {
  const info = search(ip);
  if (!info) return "内网";
  const { country, province, city } = info;
  if (country === "中国") return formatChinaLocation(province, city);
  const matched = matchChinaRegion(country, province, city);
  if (matched) return matched;
  return country || "内网";
}

export function ip2country(ip: string): string {
  const info = search(ip);
  if (!info) return "内网";
  const { country, province, city } = info;
  if (country === "中国") return formatChinaLocation(province, city);
  const matched = matchChinaRegion(country, province, city);
  if (matched) return matched;
  return country || "内网";
}

process.on("exit", () => {
  v4db?.close();
  v6db?.close();
});
