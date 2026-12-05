// The build maps these names to the concept being built (build.mjs).
declare module "concept:core" {
	export const core: import("./types.ts").Core;
}
declare module "concept:dsp" {
	export const dsp: import("./types.ts").DspDef;
}
declare module "concept:face" {
	export const face: import("./types.ts").Face;
}
declare const __WORKLET__: string;
