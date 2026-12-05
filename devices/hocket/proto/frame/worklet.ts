// AudioWorklet (and ScriptProcessor fallback): engine + output stage behind one small message protocol.
import { core } from "concept:core";
import { dsp } from "concept:dsp";
import { Chain, Engine } from "./engine.ts";

/** One audio host: feed it messages, call render() per block, it posts views <= 30 times a second. */
export class Player {
	engine: Engine;
	chain: Chain;
	private post: (m: any) => void;
	private sinceView = 0;
	private every: number;
	private first = true;
	constructor(sr: number, setup: any, post: (m: any) => void) {
		this.engine = new Engine(core, dsp, sr, setup);
		this.chain = new Chain(sr);
		this.post = post;
		this.every = sr / 30;
	}
	message(m: any): void {
		const e = this.engine;
		if (m.t === "state") e.setState(m.state);
		else if (m.t === "params") e.setParams(m.params);
		else if (m.t === "host") e.setHost(m.host);
		else if (m.t === "volume") this.chain.volume = m.v;
		else if (m.t === "play") {
			// the very first start fades in slowly (ears), later ones only avoid a click
			this.chain.start(e.sr * (this.first ? 0.6 : 0.01));
			this.first = false;
			e.play(m.from ?? 0);
		} else if (m.t === "stop") {
			e.stop();
			this.view();
		}
	}
	render(L: Float32Array, R: Float32Array, n: number): void {
		this.engine.process(L, R, n);
		this.chain.process(L, R, n);
		this.sinceView += n;
		if (this.sinceView >= this.every) {
			this.sinceView = 0;
			this.view();
		}
	}
	private view(): void {
		const e = this.engine;
		e.snapshot();
		this.post({ t: "view", beat: e.beat, playing: e.playing, voices: e.voices.slice(), disp: e.disp.slice(), notes: e.fresh.length, peak: this.chain.peak, gr: this.chain.gr, bad: this.chain.bad });
		e.fresh.length = 0;
		this.chain.peak = 0;
		this.chain.gr = 1;
	}
}

declare const registerProcessor: any, AudioWorkletProcessor: any, sampleRate: number;
if (typeof registerProcessor === "function") {
	class P extends AudioWorkletProcessor {
		player: Player;
		constructor(o: any) {
			super();
			const port = (this as any).port;
			this.player = new Player(sampleRate, o.processorOptions.setup, (m) => port.postMessage(m));
			for (const m of o.processorOptions.first ?? []) this.player.message(m);
			port.onmessage = (ev: any) => this.player.message(ev.data);
		}
		process(_in: any, out: Float32Array[][]): boolean {
			const o = out[0];
			this.player.render(o[0], o[1] ?? o[0], o[0].length);
			return true;
		}
	}
	registerProcessor("hocket", P);
}
