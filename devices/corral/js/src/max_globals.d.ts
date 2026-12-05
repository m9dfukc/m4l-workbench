// Globals that the copied prototype code names but Max's v8 does not have (or not for certain). Only for the Max-facing
// type check (tsconfig.json); Node has them. structuredClone is put in by polyfill_max.ts; URLSearchParams is only reached
// when a page has a location (sheet_model.ts `asked`), which Max has not.
declare function structuredClone<T>(value: T): T;
declare class URLSearchParams {
	constructor(init?: string);
	get(name: string): string | null;
}
