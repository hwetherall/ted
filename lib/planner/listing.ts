// Parse text pasted by a committee member. No external request or page execution.
export function readListing(text: string) {
  const number = (pattern: RegExp) => Number(text.match(pattern)?.[1] || 0);
  const total =
    text.match(
      /\$([\d,]+(?:\.\d{1,2})?)\s*(?:AUD\s*)?(?:total|for 2 nights)/i,
    ) ||
    text.match(
      /total(?: before taxes)?\s*(?:AUD\s*)?\$([\d,]+(?:\.\d{1,2})?)/i,
    );
  return {
    name: text
      .split("\n")
      .map((s) => s.trim())
      .find((s) => s && !s.startsWith("http") && !/^\d/.test(s))
      ?.slice(0, 160),
    url: text.match(/https?:\/\/[^\s]+/i)?.[0],
    price: total ? Math.round(Number(total[1].replaceAll(",", "")) * 100) : 0,
    capacity: number(/(\d+)\+?\s*guests?\b/i),
    beds: number(/(\d+)\s*beds?\b/i),
    bedrooms: number(/(\d+)\s*bedrooms?\b/i),
  };
}

// Only infer an identifier from the link. No host, price or availability is assumed.
export function listingLabel(link: string) {
  try {
    const { hostname, pathname, protocol } = new URL(link);
    if (!["https:", "http:"].includes(protocol)) return "";
    const airbnb = /(^|\.)airbnb\.(com|com\.au|co\.uk|ca|co\.nz)$/i.test(
      hostname,
    );
    const key = pathname.split("/").filter(Boolean).pop();
    return [airbnb ? "Airbnb" : hostname.replace(/^www\./, ""), key?.slice(-12)]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 160);
  } catch {
    return "";
  }
}
