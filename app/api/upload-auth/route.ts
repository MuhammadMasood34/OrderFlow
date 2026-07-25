import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getUploadAuthParams } from "@/lib/imagekit"

export async function GET() {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const params = getUploadAuthParams()
  return NextResponse.json(params)
}