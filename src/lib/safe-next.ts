/** Auth redirect path. Only a single-slash relative path is accepted. */
export function safeNext(next: string | null): string {
  if (!next || !/^\/(?!\/)[\w./-]*$/.test(next)) return "/";
  return next;
}

export function httpsUrl(url: string | null | undefined): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}
