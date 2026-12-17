import { NextResponse, type NextRequest } from "next/server";
import { isTedHost, requestHost } from "@/lib/hosts";

// During planning only the organiser app, sign-in and essential assets are reachable.
// The old team sheet and guest endpoints stay closed even for existing sessions.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    isTedHost(requestHost(request.headers)) ||
    ![
      "/",
      "/admin",
      "/admin/login",
      "/admin/auth/callback",
      "/robots.txt",
      "/favicon.ico",
      "/woolamai.webp",
      "/days.webp",
      "/api/cron/vault-cleanup",
    ].includes(pathname)
  )
    return new NextResponse(null, { status: 404 });
  return NextResponse.next();
}
export const config = { matcher: ["/((?!_next/).*)"] };
