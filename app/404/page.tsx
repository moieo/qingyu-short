import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="text-center">
        <h1 className="text-7xl font-bold text-zinc-200 dark:text-zinc-800">404</h1>
        <div className="mt-4">
          <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">页面未找到</h2>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            您访问的链接不存在或已失效
          </p>
        </div>
        <Link
          href="/login"
          className="mt-8 inline-flex h-10 items-center rounded-md bg-zinc-900 px-6 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          返回首页
        </Link>
      </div>
    </div>
  );
}
