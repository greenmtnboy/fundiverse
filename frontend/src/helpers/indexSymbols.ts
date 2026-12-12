interface IndexElement {
  ticker: string;
  listings?: Array<string>;
}

/** Every symbol that counts toward an index element. */
export function elementSymbols(element: IndexElement): Array<string> {
  return [element.ticker, ...(element.listings ?? [])];
}

/**
 * Look up index elements by any symbol they can be held under. An element's own
 * ticker wins over another element's alternate listing.
 */
export function elementsBySymbol<T extends IndexElement>(
  elements: Array<T>,
): Map<string, T> {
  const bySymbol = new Map<string, T>();
  elements.forEach((element) => bySymbol.set(element.ticker, element));
  elements.forEach((element) =>
    element.listings?.forEach((symbol) => {
      if (!bySymbol.has(symbol)) {
        bySymbol.set(symbol, element);
      }
    }),
  );
  return bySymbol;
}
