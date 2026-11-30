export const PRODUCT_COURSE_MAP = [];

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function similarity(left, right) {
  if (!left || !right) return 0;
  if (left === right) return 1;

  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0];
    previous[0] = leftIndex;

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const above = previous[rightIndex];
      const cost =
        left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;

      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + cost,
      );
      diagonal = above;
    }
  }

  return 1 - previous[right.length] / Math.max(left.length, right.length);
}

export function matchProducts(items) {
  return items.flatMap((item, itemIndex) => {
    const itemName = normalize(item.name);
    if (!itemName) return [];

    const candidates = PRODUCT_COURSE_MAP.map((product) => {
      const patterns = Array.isArray(product.match_patterns)
        ? product.match_patterns
        : [];
      return {
        product,
        score: patterns.length
          ? Math.max(
              ...patterns.map((pattern) =>
                similarity(itemName, normalize(pattern)),
              ),
            )
          : 0,
      };
    })
      .filter(({ score }) => score >= 0.8)
      .sort((left, right) => right.score - left.score);

    if (!candidates.length) return [];

    const ambiguous =
      candidates.length > 1 &&
      candidates[0].score - candidates[1].score < 0.03;

    return candidates.slice(0, ambiguous ? 2 : 1).map(({ product, score }) => ({
      sku: product.sku,
      displayName: product.display_name,
      courses: product.courses,
      itemIndex,
      similarity: Number(score.toFixed(2)),
      ambiguous,
    }));
  });
}
