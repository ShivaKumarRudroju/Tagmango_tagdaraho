"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSessionStorageValue } from "../../lib/use-session-storage-value";

export default function ConfirmPage() {
  const router = useRouter();
  const leadRaw = useSessionStorageValue("billUnlockLead");
  const billRaw = useSessionStorageValue("billUpload");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const storedData = useMemo(() => {
    if (leadRaw === null || billRaw === null) {
      return { loaded: false, lead: null, bill: null };
    }

    try {
      const lead = JSON.parse(leadRaw);
      const bill = JSON.parse(billRaw);
      const valid = Boolean(lead && Array.isArray(bill?.parsedBill?.items));
      return { loaded: true, lead: valid ? lead : null, bill: valid ? bill : null };
    } catch {
      return { loaded: true, lead: null, bill: null };
    }
  }, [billRaw, leadRaw]);

  const { loaded, lead, bill } = storedData;

  useEffect(() => {
    if (loaded && (!lead || !bill)) router.replace("/upload-bill");
  }, [bill, lead, loaded, router]);

  const parsedBill = bill?.parsedBill;
  const matchedProducts = parsedBill?.our_products || [];
  const items = parsedBill?.items || [];
  const matchedItemIndexes = new Set(
    matchedProducts.map((product) => product.itemIndex),
  );

  const handleSubmit = async () => {
    if (!lead || !bill || !confirmed || matchedProducts.length === 0) return;

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead, bill, confirmed: true }),
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(
          payload?.error ||
            "Course unlock is not available right now. Please try again later.",
        );
      }

      sessionStorage.setItem("billUnlockSummary", JSON.stringify(payload));
      router.push("/success");
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!loaded) return null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#EDE7D8] px-4 py-12 font-sans text-[#1C1B19]">
      <div className="w-full max-w-3xl rounded-xl border border-[#C4BDAC] bg-[#FBF8F2] p-8 shadow-sm">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#8C8577]">
          Step 3 of 4
        </p>
        <h1 className="mt-3 text-3xl font-semibold">Confirm your purchase</h1>
        <p className="mt-2 text-[#4A4438]">
          Check the items we found on your bill. Only matched products are
          eligible to unlock courses.
        </p>

        <div className="mt-6 grid gap-2 rounded-lg border border-[#C4BDAC] bg-[#F5F1E8] p-5 text-sm sm:grid-cols-2">
          <p>
            <span className="font-semibold">Name:</span> {lead?.name || "—"}
          </p>
          <p>
            <span className="font-semibold">Phone:</span> {lead?.phone || "—"}
          </p>
          <p>
            <span className="font-semibold">Email:</span> {lead?.email || "—"}
          </p>
          <p>
            <span className="font-semibold">Merchant:</span>{" "}
            {parsedBill?.merchant || "Not legible"}
          </p>
          <p>
            <span className="font-semibold">Bill date:</span>{" "}
            {parsedBill?.date || "Not legible"}
          </p>
          <p>
            <span className="font-semibold">Bill file:</span>{" "}
            {bill?.fileName || "—"}
          </p>
        </div>

        <section className="mt-6">
          <h2 className="text-lg font-semibold">Items on the bill</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-[#C4BDAC]">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-[#F5F1E8]">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">Unit price</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Course eligibility</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const matches = matchedProducts.filter(
                    (product) => product.itemIndex === index,
                  );
                  return (
                    <tr
                      key={`${item.name}-${index}`}
                      className={`border-t border-[#DED7C8] ${
                        matchedItemIndexes.has(index) ? "bg-[#E8F0E3]" : ""
                      }`}
                    >
                      <td className="px-3 py-2">{item.name || "Not legible"}</td>
                      <td className="px-3 py-2">{item.qty ?? "—"}</td>
                      <td className="px-3 py-2">{item.price ?? "—"}</td>
                      <td className="px-3 py-2">{item.total ?? "—"}</td>
                      <td className="px-3 py-2">
                        {matches.length
                          ? matches.map((product) => product.displayName).join(", ")
                          : "Not matched"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {matchedProducts.length > 0 ? (
          <section className="mt-6 rounded-lg border border-[#8FA488] bg-[#E8F0E3] p-5">
            <h2 className="font-semibold">Products matched to courses</h2>
            <ul className="mt-3 space-y-3">
              {matchedProducts.map((product, index) => (
                <li
                  key={`${product.sku}-${product.itemIndex}-${index}`}
                  className="text-sm"
                >
                  <p className="font-semibold">{product.displayName}</p>
                  {product.ambiguous && (
                    <p className="text-[#8A4B16]">
                      This product match is uncertain. Please review it
                      carefully.
                    </p>
                  )}
                  {product.courses?.length > 0 ? (
                    <p>
                      Courses: {product.courses.join(", ")}
                    </p>
                  ) : (
                    <p>No course is configured for this product.</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : parsedBill?.product_catalog_ready ? (
          <div className="mt-6 rounded-lg border border-[#D4A77A] bg-[#FFF1E3] p-5 text-sm text-[#4A4438]">
            We couldn&apos;t match one of our products on this bill. Try another
            clear photo or file.
            <button
              type="button"
              onClick={() => router.push("/upload-bill")}
              className="mt-3 block font-semibold underline"
            >
              Try another bill
            </button>
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-[#D4A77A] bg-[#FFF1E3] p-5 text-sm text-[#4A4438]">
            The product-to-course catalog has not been configured yet, so this
            bill cannot be checked for course eligibility. No course has been
            unlocked.
          </div>
        )}

        {matchedProducts.length > 0 && (
          <label className="mt-6 flex items-start gap-3 text-sm text-[#4A4438]">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#B23A2E]"
            />
            <span>Yes, I bought the matched product(s) listed above.</span>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-md border border-[#B23A2E] bg-[#FCEBE8] px-4 py-3 text-sm text-[#7D261E]"
          >
            {error}
          </p>
        )}

        <div className="mt-8 flex gap-3">
          <button
            type="button"
            onClick={() => router.push("/upload-bill")}
            className="flex-1 border-2 border-[#1C1B19] bg-transparent py-3 font-mono text-sm uppercase tracking-wide text-[#1C1B19] transition-colors hover:bg-[#F0E6D3]"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={
              !confirmed || matchedProducts.length === 0 || submitting
            }
            className="flex-1 border-2 border-[#1C1B19] bg-[#1C1B19] py-3 font-mono text-sm uppercase tracking-wide text-[#FBF8F2] transition-colors hover:border-[#B23A2E] hover:bg-[#B23A2E] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Submitting…" : "Confirm & unlock course"}
          </button>
        </div>
      </div>
    </main>
  );
}
