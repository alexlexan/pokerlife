const safeDecode = (path: string): string => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

/** Same path, percent-encoded or not (Cyrillic slugs come back encoded from usePathname). */
export const samePath = (a: string, b: string): boolean => safeDecode(a) === safeDecode(b);
