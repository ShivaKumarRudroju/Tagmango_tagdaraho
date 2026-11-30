import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Course unlock is not enabled yet. The TagMango API contract and Google Sheets integration must be configured first. Your bill has not been submitted.",
    },
    { status: 503 },
  );
}
