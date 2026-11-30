// Host test harness for the tg gen~ C++ export (devices/tg/gen/tg.genexpr).
//
// Compiled by devices/tg/test/host/run.sh against the export in build/tg/export/cpp
// (tools/gen-export.sh tg). Renders the gen~ offline into float32 WAVs; no audio device is
// touched. The exported C++ stays in build/ (gitignored, export licence unchecked).
//
// Usage: render OUT.wav [options]
//   --sr HZ            sample rate (default 48000)
//   --vs N             vector size (default 64)
//   --seconds S        length (default 4)
//   --set NAME=V       set a gen Param at t = 0 (repeatable)
//   --at T NAME=V      set a gen Param at time T seconds (block boundary; repeatable)
//   --tap OUT.wav      also write out3 (the voice sum before the output normaliser) as a mono WAV
//   --params           list the gen Params and exit

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include "genlib.h"
#include "tg.cpp"

namespace {

struct ParamChange {
	long frame;
	long index;
	double value;
};

[[noreturn]] void die(const std::string &msg) {
	std::fprintf(stderr, "render: %s\n", msg.c_str());
	std::exit(2);
}

long param_index(CommonState *s, const std::string &name) {
	for (long i = 0; i < tg::num_params(); ++i)
		if (name == tg::getparametername(s, i)) return i;
	die("unknown param '" + name + "' (use --params)");
}

void parse_assign(CommonState *s, const std::string &a, long frame, std::vector<ParamChange> &out) {
	auto eq = a.find('=');
	if (eq == std::string::npos) die("expected NAME=VALUE, got '" + a + "'");
	out.push_back({frame, param_index(s, a.substr(0, eq)), std::atof(a.c_str() + eq + 1)});
}

void put_u32(FILE *f, uint32_t v) { std::fwrite(&v, 4, 1, f); }
void put_u16(FILE *f, uint16_t v) { std::fwrite(&v, 2, 1, f); }

void write_wav(const char *path, const std::vector<float> &inter, int sr, int ch) {
	FILE *f = std::fopen(path, "wb");
	if (!f) die(std::string("cannot write ") + path);
	uint32_t bytes = uint32_t(inter.size() * 4);
	std::fwrite("RIFF", 1, 4, f); put_u32(f, 36 + bytes); std::fwrite("WAVE", 1, 4, f);
	std::fwrite("fmt ", 1, 4, f); put_u32(f, 16); put_u16(f, 3); put_u16(f, uint16_t(ch));
	put_u32(f, uint32_t(sr)); put_u32(f, uint32_t(sr) * 4 * uint32_t(ch)); put_u16(f, uint16_t(4 * ch));
	put_u16(f, 32);
	std::fwrite("data", 1, 4, f); put_u32(f, bytes);
	std::fwrite(inter.data(), 4, inter.size(), f);
	std::fclose(f);
}

}  // namespace

int main(int argc, char **argv) {
	int sr = 48000, vs = 64;
	double seconds = 4.0;
	const char *out = nullptr, *tap = nullptr;
	std::vector<std::string> sets;
	std::vector<std::pair<double, std::string>> ats;
	bool list = false;

	for (int i = 1; i < argc; ++i) {
		std::string a = argv[i];
		auto next = [&]() -> const char * { if (++i >= argc) die("missing value after " + a); return argv[i]; };
		if (a == "--sr") sr = std::atoi(next());
		else if (a == "--vs") vs = std::atoi(next());
		else if (a == "--seconds") seconds = std::atof(next());
		else if (a == "--set") sets.push_back(next());
		else if (a == "--at") { double t = std::atof(next()); ats.push_back({t, next()}); }
		else if (a == "--tap") tap = next();
		else if (a == "--params") list = true;
		else if (a == "-h" || a == "--help") { std::puts("see the header of render.cpp"); return 0; }
		else if (!a.empty() && a[0] == '-') die("unknown option " + a);
		else out = argv[i];
	}

	CommonState *s = (CommonState *)tg::create(sr, vs);
	if (list) {
		for (long i = 0; i < tg::num_params(); ++i) {
			t_param v; tg::getparameter(s, i, &v);
			std::printf("%-10s %g  [%g, %g]\n", tg::getparametername(s, i), v,
			            tg::getparametermin(s, i), tg::getparametermax(s, i));
		}
		return 0;
	}
	if (!out) die("no output file (render OUT.wav ...)");

	std::vector<ParamChange> changes;
	for (auto &a : sets) parse_assign(s, a, 0, changes);
	for (auto &t : ats) parse_assign(s, t.second, long(t.first * sr), changes);

	// gen~ keeps one inlet even when the code reads none: feed it silence
	const int nin = int(tg::num_inputs());
	if (nin > 1) die("the export has " + std::to_string(nin) + " inputs, expected 0 or 1");
	const int nout = int(tg::num_outputs());
	if (nout != 3) die("the export has " + std::to_string(nout) + " outputs, expected 3");

	long frames = long(seconds * sr);
	std::vector<t_sample> i1(vs, 0.0), o1(vs), o2(vs), o3(vs);
	t_sample *ins[1] = {i1.data()};
	t_sample *outs[3] = {o1.data(), o2.data(), o3.data()};
	std::vector<float> inter, mono;
	inter.reserve(size_t(frames) * 2);
	mono.reserve(size_t(frames));

	for (long pos = 0; pos < frames; pos += vs) {
		long n = std::min<long>(vs, frames - pos);
		for (auto &c : changes)
			if (c.frame >= pos && c.frame < pos + vs) tg::setparameter(s, c.index, c.value, nullptr);
		int err = tg::perform(s, nin ? ins : nullptr, nin, outs, nout, n);
		if (err) die("perform returned error " + std::to_string(err));
		for (long k = 0; k < n; ++k) {
			inter.push_back(float(o1[k]));
			inter.push_back(float(o2[k]));
			mono.push_back(float(o3[k]));
		}
	}

	write_wav(out, inter, sr, 2);
	if (tap) write_wav(tap, mono, sr, 1);
	tg::destroy(s);
	return 0;
}
