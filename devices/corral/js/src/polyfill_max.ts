// polyfill_max: what the copied prototype code needs and Max's v8 may not give (structuredClone is the browser's and Node's,
// not the language's). Imported first by every entry. The pattern is plain JSON, so a JSON copy is exact.
const g = globalThis as { structuredClone?: <T>(v: T) => T };
if (typeof g.structuredClone !== "function") g.structuredClone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
export {};
