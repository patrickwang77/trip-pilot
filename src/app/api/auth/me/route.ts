import { NextResponse } from "next/server";
import { verifyRequestAuth } from "@/lib/firebase/admin";

export async function GET(request: Request) {
  const caller = await verifyRequestAuth(request);
  if (!caller) {
    return NextResponse.json(
      { error: "未登入或憑證無效" },
      { status: 401 }
    );
  }
  return NextResponse.json(caller);
}
