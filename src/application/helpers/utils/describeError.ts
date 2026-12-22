const SENSITIVE: Array<[RegExp, string]> = [
  [/(\w+:\/\/)[^\s/@]+@/g, "$1[credentials]@"],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[token]"],
  [/\$2[aby]\$\d+\$[./A-Za-z0-9]{53}/g, "[hash]"],
  [/\b[a-f0-9]{64,}\b/gi, "[token]"],
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[cpf]"],
  [/\b\d{11,}\b/g, "[number]"],
];

/** Text of an error that is safe to store in a log. */
export const describeError = (error: any): string =>
  SENSITIVE.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    String(error?.stack ?? error?.message ?? error)
  );
