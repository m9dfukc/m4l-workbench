// Runs our .genexpr in Node: translates the subset of GenExpr that stringline.genexpr uses into JavaScript.
// Offline test tool, our own code. What it knows about gen~: x / 0 = 0, comparisons give 1 or 0, && and || give 1 or 0,
// peek outside the range reads 0, Data holds 64-bit numbers, buffer~ holds 32-bit numbers, a Param changes at a vector start.
// It does not show what Max's own compiler does with the code; tools/check.sh runs gencheck for that.
type Tok = { t: "num" | "id" | "str" | "op"; s: string };
function lex(src: string): Tok[] {
	const out: Tok[] = [];
	const re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|("(?:[^"]*)")|(\d+\.?\d*(?:e-?\d+)?|\.\d+)|([A-Za-z_]\w*)|(\+=|-=|\*=|<=|>=|==|!=|&&|\|\||[-+*/%<>=?:;,(){}])/gy;
	let m: RegExpExecArray | null;
	while (re.lastIndex < src.length) {
		const at = re.lastIndex;
		m = re.exec(src);
		if (!m) throw new Error("cannot read: " + src.slice(at, at + 40));
		if (m[1]) out.push({ t: "str", s: m[1].slice(1, -1) });
		else if (m[2]) out.push({ t: "num", s: m[2] });
		else if (m[3]) out.push({ t: "id", s: m[3] });
		else if (m[4]) out.push({ t: "op", s: m[4] });
	}
	return out;
}

const FUNCS: Record<string, string> = {
	floor: "Math.floor", max: "Math.max", min: "Math.min", abs: "Math.abs", exp: "Math.exp", cos: "Math.cos", sin: "Math.sin",
	sqrt: "Math.sqrt", pow: "Math.pow", mtof: "R.mtof", mix: "R.mix", clamp: "R.clip", clip: "R.clip", fixnan: "R.fixnan", fixdenorm: "R.fixdenorm",
};
const R = {
	div: (a: number, b: number) => (b === 0 ? 0 : a / b),
	mtof: (m: number) => 440 * Math.pow(2, (m - 69) / 12),
	mix: (a: number, b: number, t: number) => a + (b - a) * t,
	clip: (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x),
	fixnan: (x: number) => (Number.isFinite(x) ? x : 0),
	fixdenorm: (x: number) => (x < 1e-18 && x > -1e-18 ? 0 : x),
	peek: (d: Mem, i: number, ch: number) => (i >= 0 && i < d.n && ch >= 0 && ch < d.ch ? d.a[Math.trunc(i) * d.ch + Math.trunc(ch)] : 0),
	poke: (d: Mem, v: number, i: number, ch: number) => {
		if (i >= 0 && i < d.n && ch >= 0 && ch < d.ch) d.a[Math.trunc(i) * d.ch + Math.trunc(ch)] = v;
		return 0;
	},
};
interface Mem {
	n: number;
	ch: number;
	a: Float32Array | Float64Array;
}

export interface Engine {
	params: Record<string, number>;
	/** runs n samples; ins = four arrays, outs = four arrays, all from index 0 */
	run(ins: Float64Array[], outs: Float64Array[], n: number): void;
	data: Record<string, Mem>;
}

/** src = the text of the .genexpr */
export function load(src: string, buffers: Record<string, Float32Array>, sr: number, vectorsize: number): Engine {
	const toks = lex(src);
	let i = 0;
	const peekTok = () => toks[i] ?? { t: "op", s: "<end>" };
	const is = (s: string) => peekTok().s === s && peekTok().t !== "str";
	const eat = (s: string) => {
		if (!is(s)) throw new Error(`expected ${s}, found ${peekTok().s} after ${toks.slice(Math.max(0, i - 8), i).map((t) => t.s).join(" ")}`);
		i++;
	};
	const params: Record<string, number> = {};
	const range: Record<string, [number, number]> = {};
	const data: Record<string, Mem> = {};
	const hist: Record<string, number> = {};
	const vars = new Set<string>();
	const name = (s: string) => (s === "samplerate" || s === "vectorsize" ? s : "$" + s);
	// expressions
	const primary = (): string => {
		const t = toks[i++];
		if (t.t === "num") return t.s;
		if (t.s === "(") {
			const e = expr();
			eat(")");
			return `(${e})`;
		}
		if (t.s === "-") return `(-${primary()})`;
		if (t.t === "id" && is("(")) {
			i++;
			const args: string[] = [];
			while (!is(")")) {
				if (peekTok().t === "id" && toks[i + 1]?.s === "=" ) {
					i += 3; // interp="none", boundmode="ignore"
				} else args.push(expr());
				if (is(",")) i++;
			}
			eat(")");
			if (t.s === "peek" || t.s === "poke") return `R.${t.s}(${[...args, ...(t.s === "peek" && args.length < 3 ? ["0"] : [])].join(", ")})`;
			if (!FUNCS[t.s]) throw new Error("unknown function " + t.s);
			return `${FUNCS[t.s]}(${args.join(", ")})`;
		}
		if (t.t !== "id") throw new Error(`unexpected ${t.s} after ${toks.slice(Math.max(0, i - 8), i).map((x) => x.s).join(" ")}`);
		return name(t.s);
	};
	const level = (ops: string[], next: () => string, make: (o: string, a: string, b: string) => string) => (): string => {
		let a = next();
		while (peekTok().t === "op" && ops.indexOf(peekTok().s) >= 0) {
			const o = toks[i++].s;
			a = make(o, a, next());
		}
		return a;
	};
	const mul = level(["*", "/"], primary, (o, a, b) => (o === "*" ? `(${a} * ${b})` : `R.div(${a}, ${b})`));
	const add = level(["+", "-"], mul, (o, a, b) => `(${a} ${o} ${b})`);
	const cmp = level(["<", ">", "<=", ">=", "==", "!="], add, (o, a, b) => `(${a} ${o} ${b} ? 1 : 0)`);
	const and = level(["&&"], cmp, (_o, a, b) => `(${a} !== 0 && ${b} !== 0 ? 1 : 0)`);
	const or = level(["||"], and, (_o, a, b) => `(${a} !== 0 || ${b} !== 0 ? 1 : 0)`);
	function expr(): string {
		const c = or();
		if (!is("?")) return c;
		i++;
		const a = expr();
		eat(":");
		const b = expr();
		return `(${c} !== 0 ? ${a} : ${b})`;
	}
	function assign(): string {
		const t = toks[i++];
		const op = toks[i++].s;
		const e = expr();
		if (!hist.hasOwnProperty(t.s)) vars.add(t.s);
		return `${name(t.s)} ${op} ${e}`;
	}
	function block(): string {
		eat("{");
		let s = "{\n";
		while (!is("}")) s += stmt();
		eat("}");
		return s + "}\n";
	}
	function stmt(): string {
		if (is("if")) {
			i++;
			eat("(");
			const c = expr();
			eat(")");
			let s = `if (${c} !== 0) ${block()}`;
			if (is("else")) {
				i++;
				s += "else " + (is("if") ? stmt() : block());
			}
			return s;
		}
		if (is("for")) {
			i++;
			eat("(");
			const a = assign();
			eat(";");
			const c = expr();
			eat(";");
			const u = assign();
			eat(")");
			return `for (${a}; ${c} !== 0; ${u}) ${block()}`;
		}
		const call = toks[i + 1]?.s === "(";
		const s = call ? expr() : assign();
		eat(";");
		return s + ";\n";
	}
	// declarations
	const num = () => {
		const neg = is("-");
		if (neg) i++;
		return (neg ? -1 : 1) * Number(toks[i++].s);
	};
	while (["Param", "Buffer", "Data", "History"].indexOf(peekTok().s) >= 0) {
		const kind = toks[i++].s;
		const id = toks[i++].s;
		eat("(");
		if (kind === "Buffer") {
			i++;
			const b = buffers[id];
			if (!b) throw new Error("no buffer " + id);
			data[id] = { n: b.length, ch: 1, a: b };
		} else if (kind === "Data") {
			const n = num();
			let ch = 1;
			if (is(",")) {
				i++;
				ch = num();
			}
			data[id] = { n, ch, a: new Float64Array(n * ch) };
		} else {
			const v = num();
			if (kind === "History") hist[id] = v;
			else {
				params[id] = v;
				const r: Record<string, number> = { min: -Infinity, max: Infinity };
				while (is(",")) {
					i++;
					const a = toks[i++].s;
					eat("=");
					r[a] = num();
				}
				range[id] = [r.min, r.max];
			}
		}
		eat(")");
		eat(";");
	}
	let body = "";
	while (i < toks.length) body += stmt();
	const outs = ["out1", "out2", "out3", "out4"];
	const ins = ["in1", "in2", "in3", "in4"];
	const code = `
		${Object.keys(hist).map((h) => `let ${name(h)} = ${hist[h]};`).join(" ")}
		${Object.keys(data).map((d) => `const ${name(d)} = data.${d};`).join(" ")}
		${Object.keys(params).map((d) => `let ${name(d)} = 0;`).join(" ")}
		return function (ins, outs, n) {
			${Object.keys(params).map((d) => `${name(d)} = R.clip(params.${d}, ${range[d][0]}, ${range[d][1]});`).join(" ")}
			${[...vars].filter((v) => outs.indexOf(v) < 0).map((v) => `let ${name(v)} = 0;`).join(" ")}
			for (let s = 0; s < n; s++) {
				const ${ins.map((x, q) => `${name(x)} = ins[${q}][s]`).join(", ")};
				let $out1 = 0, $out2 = 0, $out3 = 0, $out4 = 0;
				${body}
				outs[0][s] = $out1; outs[1][s] = $out2; outs[2][s] = $out3; outs[3][s] = $out4;
			}
		};`;
	const make = new Function("R", "data", "params", "samplerate", "vectorsize", code);
	const run = make(R, data, params, sr, vectorsize) as Engine["run"];
	return { params, run, data };
}
