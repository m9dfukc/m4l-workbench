// How long the engine text takes, translated to C++ (genexpr2cpp.py) and compiled with clang -O2. No Max, no sound.
// Not gen~ itself: Max compiles the text with its own compiler, so read the numbers as an order of magnitude.
// Usage: cpu [sample rate]   (run_cpu.sh builds and starts it)
#include "engine.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
static double run(const char* name, double sr, int voices, bool playing, double bpm, double beats_per_step) {
	Engine* e = new Engine;
	e->samplerate = sr;
	e->slplan.resize(1056, 1);
	e->slpages.resize(5632, 1);
	e->slhead.resize(144, 1);
	auto& p = e->slplan.d;
	p[0] = 0; p[1] = 64; p[2] = (float)beats_per_step;
	for (int r = 0; r < 8; r++) p[8 + r] = 45 + 4 * r;
	// every step one arrival of the next train; a train stands until it arrives again
	for (int q = 0; q < 64; q++) {
		int t = q % (voices ? voices : 1);
		p[32 + 2 * q] = (float)((1 << voices) - 1);
		p[33 + 2 * q] = voices ? (float)(1 + t + 8 * (q % 8) + 64 * 3 + 256 * 0 + 1024 * 3) : 0;
	}
	e->set("decay", 6); e->set("tone", 1); e->set("strikep", 1);
	double spb = 60 * sr / bpm, pos = 0, peak = 0;
	long n = (long)(sr * 20);
	double at = 0;
	auto t0 = std::chrono::steady_clock::now();
	for (long i = 0; i < n; i++) {
		if (i % 64 == 0) at = pos;
		e->in_[1] = pos - std::floor(pos); e->in_[2] = at; e->in_[3] = playing ? 1 : 0; e->in_[4] = spb;
		e->tick();
		double x = std::fabs(e->out_[1].v);
		if (x > peak) peak = x;
		if (playing) pos += 1 / spb;
	}
	double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
	printf("%-44s %5.2f %% of one core, %4.0f ns per sample, peak %.2f\n", name, 100 * s / 20, 1e9 * s / n, peak);
	delete e;
	return s / 20;
}
int main(int argc, char** argv) {
	double sr = argc > 1 ? atof(argv[1]) : 48000;
	printf("sample rate %.0f\n", sr);
	run("stopped", sr, 0, false, 120, 0.25);
	run("one train, 120 BPM, 1/16", sr, 1, true, 120, 0.25);
	run("four trains, 120 BPM, 1/16", sr, 4, true, 120, 0.25);
	run("eight trains, 120 BPM, 1/16", sr, 8, true, 120, 0.25);
	run("eight trains, 200 BPM, 1/32, longest decay", sr, 8, true, 200, 0.125);
}
