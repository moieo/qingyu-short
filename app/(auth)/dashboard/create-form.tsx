"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DigitInput } from "@/components/ui/digit-input";
import { Copy, Check } from "lucide-react";
import { useToast } from "@/components/ui/toast";

interface ShortUrlData {
  id: string;
  shortCode: string;
  originalUrl: string;
  name?: string | null;
  note?: string | null;
  passwordType: string;
  plainPassword?: string | null;
  expiresAt: string | null;
  createdAt: string;
  visitCount?: number;
  isActive?: boolean;
}

interface UserPerms {
  canCustomCode: boolean;
  canSetMaxVisits: boolean;
  maxVisitsLimit: number | null;
  canSetExpiration: boolean;
  maxExpirationDays: number | null;
  canSetPassword: boolean;
  canSetNumericPwd: boolean;
  canSetTextPwd: boolean;
  canCreatePermanent: boolean;
}

interface Props {
  onSuccess: (url: ShortUrlData) => void;
  onCancel: () => void;
  defaultDomain?: string | null;
  defaultDomainHttps?: boolean;
}

const expirationOptions = [
  { value: "1h", label: "1 小时" },
  { value: "12h", label: "12 小时" },
  { value: "24h", label: "24 小时" },
  { value: "7d", label: "7 天" },
  { value: "30d", label: "30 天" },
  { value: "90d", label: "90 天" },
  { value: "1y", label: "1 年" },
  { value: "permanent", label: "永久" },
];

export function CreateUrlForm({ onSuccess, onCancel, defaultDomain, defaultDomainHttps }: Props) {
  const [perms, setPerms] = useState<UserPerms | null>(null);
  const [domains, setDomains] = useState<{ domain: string; enableHttps: boolean }[]>([]);
  const [domainEnabled, setDomainEnabled] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState("");
  const [originalUrl, setOriginalUrl] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => { if (d.ok) setPerms(d.data); });
    fetch("/api/domains").then(r => r.json()).then(d => {
      if (d.ok) {
        setDomainEnabled(d.data.enabled);
        setDomains(d.data.domains);
        if (d.data.domains.length > 0) setSelectedDomain(d.data.domains[0].domain);
      }
    });
  }, []);
  const [expiration, setExpiration] = useState("24h");
  const [passwordType, setPasswordType] = useState("none");
  const [customPassword, setCustomPassword] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [maxVisits, setMaxVisits] = useState("");
  const [isCustomExpiration, setIsCustomExpiration] = useState(false);
  const [customExpirationDate, setCustomExpirationDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [createdData, setCreatedData] = useState<ShortUrlData | null>(null);
  const [copied, setCopied] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!name.trim()) { errs.name = "名称不能为空"; }
    // URL 校验
    try { new URL(originalUrl); }
    catch { errs.url = "请输入有效的 URL（以 http:// 或 https:// 开头）"; }
    // 自定义短码校验
    if (customCode && !/^[a-zA-Z0-9_-]{3,16}$/.test(customCode)) {
      errs.code = "仅支持字母/数字/_-，3-16位";
    }
    // 自定义过期时间
    if (isCustomExpiration && !customExpirationDate) {
      errs.exp = "请选择到期时间";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setErrors({});

    try {
      const finalExpiration =
        isCustomExpiration && customExpirationDate
          ? customExpirationDate
          : expiration;

      const res = await fetch("/api/urls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalUrl,
          name: name || undefined,
          note: note || undefined,
          domain: domainEnabled && selectedDomain ? selectedDomain : undefined,
          customCode: customCode || undefined,
          remainingVisits: maxVisits || undefined,
          expiration: finalExpiration,
          passwordType,
          customPassword:
            passwordType === "custom" || passwordType === "numeric"
              ? customPassword || undefined
              : undefined,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        setCreatedData(data.data);
        if (!data.data.plainPassword) {
          onSuccess(data.data);
        }
        toast("创建成功", "success");
      } else {
        toast(data.error || "创建失败", "error");
      }
    } catch {
      toast("网络错误", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDone = () => {
    if (createdData) onSuccess(createdData);
  };

  // 密码展示页
  if (createdData?.plainPassword) {
    const selDomain = domains.find(d => d.domain === selectedDomain);
    const protocol = selDomain?.enableHttps === false ? "http" : "https";
    const useDomain = domainEnabled && selectedDomain ? `${protocol}://${selectedDomain}` : defaultDomain ? `${defaultDomainHttps === false ? "http" : "https"}://${defaultDomain}` : null;
    const baseUrl = useDomain ?? (typeof window !== "undefined" ? window.location.origin : "");
    const shortUrl = `${baseUrl}/${createdData.shortCode}`;
    const isNumeric = /^\d{6}$/.test(createdData.plainPassword);

    return (
      <div className="space-y-4">
        <div className="rounded-md border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-950">
          <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
            请立即保存此密码，关闭后将无法再次查看
          </p>
          <div className="mt-3">
            {isNumeric ? (
              <div className="flex gap-2">
                {createdData.plainPassword.split("").map((d, i) => (
                  <div key={i}
                    className="flex h-12 w-10 items-center justify-center rounded-md border border-yellow-300 bg-yellow-100 text-lg font-mono font-bold text-yellow-900 dark:border-yellow-700 dark:bg-yellow-900 dark:text-yellow-100">
                    {d}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded border border-yellow-300 bg-yellow-100 px-3 py-2 text-lg font-mono font-bold tracking-wider text-yellow-900 dark:border-yellow-700 dark:bg-yellow-900 dark:text-yellow-100">
                  {createdData.plainPassword}
                </code>
                <Button variant="outline" size="icon"
                  onClick={() => { navigator.clipboard.writeText(createdData.plainPassword || ""); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">短链接</p>
          <p className="mt-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">{shortUrl}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={handleDone}>已保存，完成</Button>
        </div>
      </div>
    );
  }

  if (createdData) return null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        id="create-url"
        label="目标 URL"
        type="url"
        placeholder="https://example.com/very/long/url"
        value={originalUrl}
        onChange={(e) => { setOriginalUrl(e.target.value); setErrors(p => ({...p, url: "" })); }}
        error={errors.url}
        required
      />

      <Input
        id="create-name"
        label="名称"
        type="text"
        placeholder="给链接取个名字（必填）"
        value={name}
        onChange={(e) => { setName(e.target.value); setErrors(p => ({...p, name: ""})); }}
        error={errors.name}
        maxLength={50}
        required
      />

      <Input
        id="create-note"
        label="备注（可选）"
        type="text"
        placeholder="添加备注信息"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={50}
      />

      {domainEnabled && domains.length > 0 && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">访问域名</span>
          <Select value={selectedDomain} onValueChange={setSelectedDomain}
            options={domains.map(d => ({ value: d.domain, label: `${d.domain}${d.enableHttps === false ? " (HTTP)" : ""}` }))} />
        </div>
      )}

      {perms?.canCustomCode && (
        <Input id="create-code" label="自定义短码（可选）" type="text"
          placeholder="字母/数字/_-，3-16位，留空自动生成" value={customCode}
          onChange={(e) => { setCustomCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, "")); setErrors(p => ({...p, code: ""})); }}
          error={errors.code} />
      )}

      {perms?.canSetMaxVisits && (
        <Input id="create-max-visits" label="访问次数上限（可选）" type="number" min={1}
          placeholder={perms.maxVisitsLimit ? `最多 ${perms.maxVisitsLimit} 次` : "留空则不限制"}
          value={maxVisits} onChange={(e) => setMaxVisits(e.target.value.replace(/[^0-9]/g, ""))} />
      )}

      <div className="space-y-2">
        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          有效期
        </span>
        <Select
          value={isCustomExpiration ? "custom" : expiration}
          onValueChange={(v) => {
            if (v === "custom") {
              setIsCustomExpiration(true);
            } else {
              setIsCustomExpiration(false);
              setExpiration(v);
            }
          }}
          options={
            perms?.canSetExpiration
              ? [...expirationOptions, { value: "custom", label: "自定义时间" }]
              : [{ value: "24h", label: "24 小时" }]
          }
        />
      </div>

      {isCustomExpiration && (
        <Input
          id="custom-exp"
          label="自定义到期时间"
          type="datetime-local"
          value={customExpirationDate}
          onChange={(e) => { setCustomExpirationDate(e.target.value); setErrors(p => ({...p, exp: "" })); }}
          error={errors.exp}
        />
      )}

      {perms?.canSetPassword && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">密码保护</span>
          <Select value={passwordType} onValueChange={setPasswordType}
            options={[
              { value: "none", label: "无密码" },
              ...(perms.canSetNumericPwd ? [{ value: "random", label: "随机 6 位数字" }, { value: "numeric", label: "指定 6 位数字" }] : []),
              ...(perms.canSetTextPwd ? [{ value: "custom", label: "自定义文本密码" }] : []),
            ]} />
        </div>
      )}

      {passwordType === "numeric" && (
        <div className="space-y-2">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            6 位数字密码
          </span>
          <DigitInput
            value={customPassword || ""}
            onChange={setCustomPassword}
          />
          <p className="text-xs text-zinc-400">可输入指定密码，留空则随机生成</p>
        </div>
      )}

      {passwordType === "custom" && (
        <Input
          id="custom-pwd"
          label="自定义密码"
          type="text"
          placeholder="输入访问密码"
          value={customPassword}
          onChange={(e) => setCustomPassword(e.target.value)}
        />
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          取消
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "创建中..." : "创建"}
        </Button>
      </div>
    </form>
  );
}
