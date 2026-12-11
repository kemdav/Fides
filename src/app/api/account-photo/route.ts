import { NextResponse } from "next/server";
import { z } from "zod";
import { PHOTO_AUDIENCES, readOwnPhoto } from "@/features/account-photo";
import { createClient } from "@/lib/supabase/server";

const audienceSchema = z.enum(PHOTO_AUDIENCES);

/** the signed-in person's own profile photo, for the sidebar avatar */
export async function GET(request: Request): Promise<NextResponse> {
  const audience = audienceSchema.safeParse(new URL(request.url).searchParams.get("audience"));
  if (!audience.success) return new NextResponse(null, { status: 400 });

  const result = await readOwnPhoto(await createClient(), audience.data);
  if (!result.ok) {
    return new NextResponse(null, {
      status: result.code === "UNAUTHENTICATED" ? 401 : 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  return new NextResponse(result.value, {
    headers: {
      "Content-Type": result.value.type,
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
