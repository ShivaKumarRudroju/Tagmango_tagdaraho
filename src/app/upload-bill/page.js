"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSessionStorageValue } from "../../lib/use-session-storage-value";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export default function UploadBillPage() {
  const router = useRouter();
  const leadRaw = useSessionStorageValue("billUnlockLead");
  const lead = useMemo(() => {
    if (!leadRaw) return null;
    try {
      return JSON.parse(leadRaw);
    } catch {
      return null;
    }
  }, [leadRaw]);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [parsedBill, setParsedBill] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (leadRaw === "" || (leadRaw && !lead)) router.replace("/");
  }, [lead, leadRaw, router]);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) return undefined;

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => setPreviewUrl("");
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  const handleFileChange = (event) => {
    const selected = event.target.files?.[0] || null;
    event.target.value = "";
    setPreviewUrl("");
    setParsedBill(null);
    setStatus("");

    if (!selected) return;

    const validType =
      ACCEPTED_IMAGE_TYPES.has(selected.type) ||
      selected.type === "application/pdf";

    if (!validType) {
      setFile(null);
      setStatus("Choose a JPG, PNG, GIF, WebP, or PDF bill.");
      return;
    }

    if (selected.size === 0 || selected.size > MAX_FILE_SIZE) {
      setFile(null);
      setStatus("The bill must be a non-empty file no larger than 10 MB.");
      return;
    }

    setFile(selected);
  };

  const handleScan = async () => {
    if (!file) return;

    setIsProcessing(true);
    setStatus("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/parse-bill", {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || "Could not scan this bill.");
      }

      if (!Array.isArray(payload.items) || !Array.isArray(payload.our_products)) {
        throw new Error("The scan returned an unexpected bill format.");
      }

      setParsedBill(payload);
      sessionStorage.setItem(
        "billUpload",
        JSON.stringify({
          fileName: file.name,
          type: file.type,
          size: file.size,
          uploadedAt: new Date().toISOString(),
          ocrStatus: "complete",
          parsedBill: payload,
        }),
      );
      setStatus("Bill scanned. Review the extracted items before continuing.");
    } catch (error) {
      console.error("Bill scan failed:", error);
      setStatus(error.message);
      setParsedBill(null);
      sessionStorage.removeItem("billUpload");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleContinue = () => {
    if (!parsedBill?.items?.length) return;
    router.push("/confirm");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#EDE7D8] px-4 py-12 font-sans text-[#1C1B19]">
      <div className="w-full max-w-2xl rounded-xl border border-[#C4BDAC] bg-[#FBF8F2] p-8 shadow-sm">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#8C8577]">
          Step 2 of 4
        </p>
        <h1 className="mt-3 text-3xl font-semibold">Upload your bill</h1>
        <p className="mt-2 text-[#4A4438]">
          Take a clear photo or choose a JPG, PNG, WebP, or PDF up to 10 MB.
        </p>

        {lead && (
          <div className="mt-6 space-y-2 rounded-lg border border-dashed border-[#C4BDAC] bg-[#F5F1E8] p-4 text-sm text-[#4A4438]">
            <p>
              <span className="font-semibold">Name:</span> {lead.name}
            </p>
            <p>
              <span className="font-semibold">Phone:</span> {lead.phone}
            </p>
            <p>
              <span className="font-semibold">Email:</span> {lead.email}
            </p>
          </div>
        )}

        <div className="mt-8 rounded-xl border-2 border-dashed border-[#C4BDAC] bg-[#F7F3EC] p-6 text-center">
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <label className="cursor-pointer rounded-lg border border-[#1C1B19] bg-[#FBF8F2] px-4 py-3 text-sm font-medium text-[#1C1B19] hover:bg-[#F0E6D3]">
              Take photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <label className="cursor-pointer rounded-lg border border-[#1C1B19] bg-[#FBF8F2] px-4 py-3 text-sm font-medium text-[#1C1B19] hover:bg-[#F0E6D3]">
              Upload file
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          {file && (
            <div className="mt-5">
              {previewUrl ? (
                <div className="relative mx-auto h-80 w-full">
                  <Image
                  src={previewUrl}
                  alt="Preview of the selected bill"
                    fill
                    unoptimized
                    className="rounded-lg border border-[#C4BDAC] object-contain"
                  />
                </div>
              ) : (
                <p className="rounded-lg border border-[#C4BDAC] bg-[#FBF8F2] p-5 text-sm">
                  PDF selected: {file.name}
                </p>
              )}
              <p className="mt-2 break-all text-sm text-[#4A4438]">
                {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
              </p>
            </div>
          )}

          {isProcessing && (
            <div
              role="status"
              className="mt-5 flex items-center justify-center gap-3 rounded-md border border-[#C4BDAC] bg-[#F5F1E8] px-3 py-3 text-sm text-[#4A4438]"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#1C1B19] border-t-transparent" />
              <span>Reading your bill…</span>
            </div>
          )}

          {status && !isProcessing && (
            <p
              role="status"
              className="mt-4 rounded-md border border-[#C4BDAC] bg-[#F5F1E8] px-3 py-2 text-left text-sm text-[#4A4438]"
            >
              {status}
            </p>
          )}

          {file && !parsedBill && !isProcessing && (
            <button
              type="button"
              onClick={handleScan}
              className="mt-5 w-full border-2 border-[#1C1B19] bg-[#1C1B19] py-3 font-mono text-sm uppercase tracking-wide text-[#FBF8F2] transition-colors hover:border-[#B23A2E] hover:bg-[#B23A2E]"
            >
              Read bill
            </button>
          )}
        </div>

        {parsedBill && (
          <section className="mt-6 rounded-lg border border-[#C4BDAC] bg-[#F5F1E8] p-5">
            <h2 className="text-lg font-semibold">Extracted bill</h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold">Merchant</dt>
                <dd>{parsedBill.merchant || "Not legible"}</dd>
              </div>
              <div>
                <dt className="font-semibold">Purchase date</dt>
                <dd>{parsedBill.date || "Not legible"}</dd>
              </div>
            </dl>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#C4BDAC]">
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Unit price</th>
                    <th className="py-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedBill.items.map((item, index) => (
                    <tr key={`${item.name}-${index}`} className="border-b border-[#DED7C8]">
                      <td className="py-2 pr-3">{item.name || "Not legible"}</td>
                      <td className="py-2 pr-3">{item.qty ?? "—"}</td>
                      <td className="py-2 pr-3">{item.price ?? "—"}</td>
                      <td className="py-2">{item.total ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="flex-1 border-2 border-[#1C1B19] bg-transparent py-3.5 font-mono text-sm uppercase tracking-wide text-[#1C1B19] transition-colors hover:bg-[#F0E6D3]"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleContinue}
            disabled={!parsedBill?.items?.length || isProcessing}
            className="flex-1 border-2 border-[#1C1B19] bg-[#1C1B19] py-3.5 font-mono text-sm uppercase tracking-wide text-[#FBF8F2] transition-colors hover:border-[#B23A2E] hover:bg-[#B23A2E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continue →
          </button>
        </div>
      </div>
    </main>
  );
}
