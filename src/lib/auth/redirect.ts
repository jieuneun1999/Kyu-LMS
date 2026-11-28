const protectedPaths = ["/home", "/work", "/courses", "/updates", "/settings", "/connect", "/teacher", "/teaching"];

export function isStudentPath(path: string) {
  return protectedPaths.some((base) => path === base || path.startsWith(`${base}/`));
}

export function safeReturnPath(input: unknown, fallback = "/home"): string {
  if (typeof input !== "string" || !input.startsWith("/") || /[\\\u0000-\u0020]/.test(input)) return fallback;
  try {
    const url = new URL(input, "https://kyu.invalid");
    if (url.origin !== "https://kyu.invalid" || /[\\\u0000-\u0020]/.test(decodeURIComponent(url.pathname))) return fallback;
    return isStudentPath(url.pathname) ? `${url.pathname}${url.search}${url.hash}` : fallback;
  } catch {
    return fallback;
  }
}
