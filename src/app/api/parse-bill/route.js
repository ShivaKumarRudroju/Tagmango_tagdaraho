import { NextResponse } from "next/server";
import {
  matchProducts,
  PRODUCT_COURSE_MAP,
} from "../../../lib/product-course-map";

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const MODEL_ID = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

function normalizeNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;

  const normalized = String(value).replace(/[₹,\s]/g, "").replace(/^Rs\.?/i, "");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function normalizeResponse(payload) {
  if (!payload || !Array.isArray(payload.items)) {
    throw new Error("Claude returned an invalid bill format.");
  }

  const date = String(payload.date || "").trim();
  const dateMatch = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const normalizedDate = dateMatch
    ? new Date(
        Date.UTC(
          Number(dateMatch[1]),
          Number(dateMatch[2]) - 1,
          Number(dateMatch[3]),
        ),
      )
    : null;
  const validDate =
    normalizedDate &&
    normalizedDate.getUTCFullYear() === Number(dateMatch[1]) &&
    normalizedDate.getUTCMonth() === Number(dateMatch[2]) - 1 &&
    normalizedDate.getUTCDate() === Number(dateMatch[3]);

  const items = payload.items.map((item) => ({
    name: String(item?.name || "").trim(),
    qty: normalizeNumber(item?.qty),
    price: normalizeNumber(item?.price),
    total: normalizeNumber(item?.total),
  }));

  return {
    merchant: String(payload.merchant || "").trim(),
    date: validDate ? date : "",
    items,
    our_products: matchProducts(items),
    product_catalog_ready: PRODUCT_COURSE_MAP.length > 0,
  };
}

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Claude did not return a JSON bill.");
  return JSON.parse(match[0]);
}

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Choose a bill image or PDF to scan." },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "The bill must be a non-empty file no larger than 10 MB." },
        { status: 400 },
      );
    }

    const isPdf = file.type === "application/pdf";
    if (!isPdf && !IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Use a JPG, PNG, GIF, WebP, or PDF bill." },
        { status: 415 },
      );
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY is not configured on the server." },
        { status: 503 },
      );
    }

    const source = {
      type: "base64",
      media_type: file.type,
      data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    };
    const document = isPdf
      ? { type: "document", source }
      : { type: "image", source };

    const response = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL_ID,
        max_tokens: 3000,
        system: `You are parsing an Indian retail purchase receipt. Extract the merchant name, purchase date, and every printed line item. Return JSON only with this exact schema:
{"merchant":"string","date":"YYYY-MM-DD or empty string","items":[{"name":"string","qty":number or null,"price":number or null,"total":number or null}]}
Use the printed product name, quantity, unit price, and line total. Do not include taxes, discounts, subtotals, or payment lines as products. Do not guess: use null for illegible numeric values and an empty string for illegible text. If a date cannot be confidently normalized, return an empty string. Include every legible product line, not just products from a particular brand. Do not include markdown or commentary.`,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "Extract the full basket from this bill." },
              document,
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("Anthropic bill parsing failed:", response.status, details);
      return NextResponse.json(
        { error: "The bill could not be parsed. Please try a clearer image." },
        { status: response.status >= 500 ? 502 : response.status },
      );
    }

    const data = await response.json();
    const text = data?.content
      ?.filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");
    const parsed = normalizeResponse(extractJson(text || ""));
    if (parsed.items.length === 0) {
      return NextResponse.json(
        {
          error:
            "No product lines could be read from this bill. Please try a clearer photo or PDF.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Bill parsing error:", error);
    return NextResponse.json(
      { error: "Could not read the bill. Please try another photo or PDF." },
      { status: 500 },
    );
  }
}
