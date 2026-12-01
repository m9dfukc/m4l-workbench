// Host test harness for the tg gen~ C++ export (devices/tg/gen/tg.genexpr).
//
// Compiled by devices/tg/test/host/run.sh against the export in build/tg/export/cpp
// (tools/gen-export.sh tg). Renders the gen~ offline into float32 WAVs; no audio device is
// touched. The exported C++ stays in build/ (gitignored, export licence unchecked).
//
// The display buffers: Max 9.2.1 exports a GenExpr `Buffer x("name")` without a State member; the
// generated code uses an undeclared `x` (dim, channels, read, write). This harness provides
// `tgstate` and `tgscope` as namespace-level float32 buffers before including the export, which is
// also what a bound buffer~ is (32-bit floats). --nobuf gives them dim 0 (an unbound Buffer).
//
// Transport (docs/engine-interface.md 2): the harness plays Live. in1 = the beat ramp (the fraction
// of the song position per sample, 0 while stopped), in2 = the song position in beats, in3 =
// playing, in4 = samples per beat. in2 .. in4 are message-rate values: they are sampled at the
// start of each block and held for the block (--lag N: the values of N blocks earlier).
//
// Usage: render OUT.wav [options]
//   --sr HZ            sample rate (default 48000)
//   --vs N             vector size (default 64)
//   --seconds S        length (default 4)
//   --set NAME=V       set a gen Param at t = 0 (repeatable)
//   --at T NAME=V      set a gen Param at time T seconds (block boundary; repeatable)
//   --bpm BPM          tempo from t = 0 (default: none reported, in4 = 0)
//   --tempo T BPM      tempo change at T seconds (repeatable)
//   --play T [BEAT]    start the transport at T seconds, at song position BEAT (default: where it is)
//   --stop T           stop the transport at T seconds
//   --jump T BEAT      jump to song position BEAT at T seconds (repeatable)
//   --loop B0 B1       loop the song position: reaching B1 wraps to B0
//   --lag N            in2 .. in4 arrive N blocks late (default 0)
//   --hold2 N          in2 brings a new value only every N blocks (default 1); in between it stands still
//   --nobuf            the display buffers are unbound (dim 0)
//   --lr               r3: the buffers as the shell (tg.amxd) sizes them for the L/R ring: tgstate 49 frames,
//                      tgscope 4 channels (the dumps then hold 49 / 2048 x 4 values)
//   --tap OUT.wav      also write out3 (the voice sum before the output normaliser) as a mono WAV
//   --pulses OUT.txt   write out4 (sync pulses) as lines "sample mask" for every non-zero sample
//   --state OUT.f32    dump tgstate (48 float32) at the end
//   --statelog OUT.f32 dump tgstate after every block (48 float32 each)
//   --scope OUT.f32    dump tgscope (2048 frames x 2 channels, interleaved float32) at the end
//   --params           list the gen Params and exit

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <string>
#include <vector>

#include "genlib.h"

struct HostBuffer {
	int dim;
	int channels;
	std::vector<float> data;  // frame-major, interleaved like a buffer~
	HostBuffer(int d, int c) : dim(d), channels(c), data(size_t(d) * size_t(c), 0.f) {}
	t_sample read(long i, long c) const { return data[size_t(i) * channels + c]; }
	void write(t_sample v, long i, long c) { data[size_t(i) * channels + c] = float(v); }
};

namespace tg {
HostBuffer tgstate(48, 1);
HostBuffer tgscope(2048, 2);
}  // namespace tg

#include "tg.cpp"

namespace {

struct ParamChange {
	long frame;
	long index;
	double value;
};

enum TKind { T_TEMPO, T_PLAY, T_STOP, T_JUMP };
struct TEvent {
	long frame;
	TKind kind;
	double value;
	bool has;
};

struct Msg {
	double pos, playing, spb;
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

void write_f32(const char *path, const std::vector<float> &v) {
	FILE *f = std::fopen(path, "wb");
	if (!f) die(std::string("cannot write ") + path);
	std::fwrite(v.data(), 4, v.size(), f);
	std::fclose(f);
}

}  // namespace

int main(int argc, char **argv) {
	int sr = 48000, vs = 64, lag = 0, hold2 = 1;
	double seconds = 4.0, bpm0 = 0.0, loop0 = 0.0, loop1 = 0.0;
	const char *out = nullptr, *tap = nullptr, *pulses = nullptr, *state = nullptr, *statelog = nullptr,
	           *scope = nullptr;
	std::vector<std::string> sets;
	std::vector<std::pair<double, std::string>> ats;
	struct RawT { double t; TKind kind; double value; bool has; };
	std::vector<RawT> raw;
	bool list = false, nobuf = false, lr = false;

	for (int i = 1; i < argc; ++i) {
		std::string a = argv[i];
		auto next = [&]() -> const char * { if (++i >= argc) die("missing value after " + a); return argv[i]; };
		auto isnum = [&](int k) {
			if (k >= argc) return false;
			const char *p = argv[k];
			if (*p == '-' && p[1] != '-') ++p;
			return std::isdigit((unsigned char)*p) || *p == '.';
		};
		if (a == "--sr") sr = std::atoi(next());
		else if (a == "--vs") vs = std::atoi(next());
		else if (a == "--seconds") seconds = std::atof(next());
		else if (a == "--set") sets.push_back(next());
		else if (a == "--at") { double t = std::atof(next()); ats.push_back({t, next()}); }
		else if (a == "--bpm") bpm0 = std::atof(next());
		else if (a == "--tempo") { double t = std::atof(next()); raw.push_back({t, T_TEMPO, std::atof(next()), true}); }
		else if (a == "--play") {
			double t = std::atof(next());
			if (isnum(i + 1)) raw.push_back({t, T_PLAY, std::atof(next()), true});
			else raw.push_back({t, T_PLAY, 0.0, false});
		}
		else if (a == "--stop") raw.push_back({std::atof(next()), T_STOP, 0.0, false});
		else if (a == "--jump") { double t = std::atof(next()); raw.push_back({t, T_JUMP, std::atof(next()), true}); }
		else if (a == "--loop") { loop0 = std::atof(next()); loop1 = std::atof(next()); }
		else if (a == "--lag") lag = std::atoi(next());
		else if (a == "--hold2") hold2 = std::max(1, std::atoi(next()));
		else if (a == "--nobuf") nobuf = true;
		else if (a == "--lr") lr = true;
		else if (a == "--tap") tap = next();
		else if (a == "--pulses") pulses = next();
		else if (a == "--state") state = next();
		else if (a == "--statelog") statelog = next();
		else if (a == "--scope") scope = next();
		else if (a == "--params") list = true;
		else if (a == "-h" || a == "--help") { std::puts("see the header of render.cpp"); return 0; }
		else if (!a.empty() && a[0] == '-') die("unknown option " + a);
		else out = argv[i];
	}

	if (lr) { tg::tgstate = HostBuffer(49, 1); tg::tgscope = HostBuffer(2048, 4); }
	if (nobuf) { tg::tgstate.dim = 0; tg::tgscope.dim = 0; }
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
	std::vector<TEvent> tev;
	for (auto &r : raw) tev.push_back({long(std::llround(r.t * sr)), r.kind, r.value, r.has});

	const int nin = int(tg::num_inputs());
	if (nin != 4) die("the export has " + std::to_string(nin) + " inputs, expected 4");
	const int nout = int(tg::num_outputs());
	if (nout != 4) die("the export has " + std::to_string(nout) + " outputs, expected 4");

	long frames = long(seconds * sr);
	std::vector<t_sample> i1(vs), i2(vs), i3(vs), i4(vs), o1(vs), o2(vs), o3(vs), o4(vs);
	t_sample *ins[4] = {i1.data(), i2.data(), i3.data(), i4.data()};
	t_sample *outs[4] = {o1.data(), o2.data(), o3.data(), o4.data()};
	std::vector<float> inter, mono, slog;
	inter.reserve(size_t(frames) * 2);
	mono.reserve(size_t(frames));
	FILE *pf = pulses ? std::fopen(pulses, "w") : nullptr;
	if (pulses && !pf) die(std::string("cannot write ") + pulses);

	// the transport: song position in beats, playing, tempo
	double pos = 0.0, bpm = bpm0;
	bool playing = false;
	std::deque<Msg> msgs;
	double held2 = 0.0;
	long block = 0;

	for (long start = 0; start < frames; start += vs) {
		long n = std::min<long>(vs, frames - start);
		for (auto &c : changes)
			if (c.frame >= start && c.frame < start + vs) tg::setparameter(s, c.index, c.value, nullptr);
		for (long k = 0; k < n; ++k) {
			for (auto &e : tev) {
				if (e.frame != start + k) continue;
				if (e.kind == T_TEMPO) bpm = e.value;
				else if (e.kind == T_PLAY) { playing = true; if (e.has) pos = e.value; }
				else if (e.kind == T_STOP) playing = false;
				else if (e.kind == T_JUMP) pos = e.value;
			}
			if (k == 0) {
				// the message-rate values of this block (plugsync~ -> sig~), possibly late
				msgs.push_back({pos, playing ? 1.0 : 0.0, bpm > 0 ? 60.0 * sr / bpm : 0.0});
				while (int(msgs.size()) > lag + 1) msgs.pop_front();
			}
			const Msg &m = msgs.front();
			if (k == 0 && block++ % hold2 == 0) held2 = m.pos;
			i1[k] = playing ? pos - std::floor(pos) : 0.0;
			i2[k] = held2;
			i3[k] = m.playing;
			i4[k] = m.spb;
			if (playing && bpm > 0) {
				pos += bpm / (60.0 * sr);
				if (loop1 > loop0 && pos >= loop1) pos -= (loop1 - loop0);
			}
		}
		int err = tg::perform(s, ins, nin, outs, nout, n);
		if (err) die("perform returned error " + std::to_string(err));
		for (long k = 0; k < n; ++k) {
			inter.push_back(float(o1[k]));
			inter.push_back(float(o2[k]));
			mono.push_back(float(o3[k]));
			if (pf && o4[k] != 0.0) std::fprintf(pf, "%ld %d\n", start + k, int(o4[k]));
		}
		if (statelog) slog.insert(slog.end(), tg::tgstate.data.begin(), tg::tgstate.data.end());
	}

	write_wav(out, inter, sr, 2);
	if (tap) write_wav(tap, mono, sr, 1);
	if (pf) std::fclose(pf);
	if (state) write_f32(state, tg::tgstate.data);
	if (statelog) write_f32(statelog, slog);
	if (scope) write_f32(scope, tg::tgscope.data);
	tg::destroy(s);
	return 0;
}
