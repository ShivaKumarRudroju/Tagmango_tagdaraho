"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSessionStorageValue } from "../../lib/use-session-storage-value";

export default function SuccessPage() {
  const router = useRouter();
  const submissionRaw = useSessionStorageValue("billUnlockSummary");
  const submission = useMemo(() => {
    if (!submissionRaw) return null;
    try {
      return JSON.parse(submissionRaw);
    } catch {
      return null;
    }
  }, [submissionRaw]);

  if (submissionRaw === null) return null;

  if (!submission?.status || submission.status !== "SUCCESS") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#EDE7D8] px-4 py-12 font-sans text-[#1C1B19]">
        <div className="w-full max-w-lg rounded-xl border border-[#C4BDAC] bg-[#FBF8F2] p-8 text-center shadow-sm">
          <h1 className="text-3xl font-semibold">No completed unlock found</h1>
          <p className="mt-4 text-[#4A4438]">
            A course is shown as unlocked only after the submission service
            confirms enrollment.
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-8 border-2 border-[#1C1B19] bg-[#1C1B19] px-6 py-3 font-mono text-sm uppercase tracking-wide text-[#FBF8F2] transition-colors hover:border-[#B23A2E] hover:bg-[#B23A2E]"
          >
            Back to home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#EDE7D8] px-4 py-12 font-sans text-[#1C1B19]">
      <div className="w-full max-w-lg rounded-xl border border-[#C4BDAC] bg-[#FBF8F2] p-8 text-center shadow-sm">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#8C8577]">
          Step 4 of 4
        </p>
        <h1 className="mt-3 text-4xl font-semibold">Course unlocked</h1>
        <p className="mt-4 text-lg text-[#4A4438]">
          Course access has been assigned to{" "}
          <strong>{submission.phone || submission.email}</strong>. Log in to
          TagMango to start learning.
        </p>

        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-8 border-2 border-[#1C1B19] bg-[#1C1B19] px-6 py-3 font-mono text-sm uppercase tracking-wide text-[#FBF8F2] transition-colors hover:border-[#B23A2E] hover:bg-[#B23A2E]"
        >
          Back to home
        </button>
      </div>
    </main>
  );
}
