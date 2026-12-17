import { NextResponse, type NextRequest } from "next/server";

export const WS_COOKIE = "tilawah_ws";

export function middleware(req: NextRequest) {
  const existing = req.cookies.get(WS_COOKIE)?.value;
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return NextResponse.next();
  }
  const id = `ws_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set("x-tilawah-ws", id);
  const res = NextResponse.next({ request: { headers: reqHeaders } });
  res.cookies.set(WS_COOKIE, id, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365 * 2,
    sameSite: "lax",
    httpOnly: false,
  });
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|fonts/|favicon.ico|sw.js|manifest.webmanifest).*)"],
};
