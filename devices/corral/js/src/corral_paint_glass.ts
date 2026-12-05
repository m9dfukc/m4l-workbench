// corral_paint_glass: jspainter of every live.* box on Corral's face (docs/build-notes.md B7). The boxes are glass: the face
// (corral_face.js, behind them) draws their words and values with the prototype's drawing code, so this painter draws
// nothing of its own. It only asks Max for Live's automation, modulation and mapping marks (Max 9.2; ignored before).
// Bundled (ES5) by tools/js-build.mjs. ES5 ONLY: var and function, no let/const, arrows, classes or template strings.

function enableAutomationDots(): void {
	try {
		box.setattr("jspainterautomation", 1);
	} catch (e) {}
}
enableAutomationDots();

function paint(): void {
	// nothing: the face behind draws this control
}
