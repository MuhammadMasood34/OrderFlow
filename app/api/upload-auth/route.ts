import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getImageKitUploadAuth } from "@/lib/imagekit";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { token, expire, signature } = getImageKitUploadAuth();

  return NextResponse.json({
    token,
    expire,
    signature,
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  });
}
