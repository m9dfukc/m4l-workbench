// Host test harness for the gen~ C++ export of the variant tg D (devices/tg/gen/tg_d.genexpr): a copy of
// render.cpp (the shared harness of A, left untouched) with the two audio inlets of the effect.
//
// Compiled by devices/tg/test/host/run_d.sh against build/tg/export-d/cpp (test/host/export_d.sh).
// Renders offline into float32 WAVs; no audio device is touched; never plays anything.
//
// Differences against render.cpp: namespace tg_d, six inputs (in5, in6 = the track's audio, from --in),
// tgstate has 64 frames. Everything else (transport, Params, taps, dumps) works as there.
//
// Usage: render_d OUT.wav [options]   (the options of render.cpp, plus:)
//   --in FILE.wav      the track's audio into in5 / in6 (float32 or 16-bit PCM WAV, mono or stereo; its
//                      sample rate is not converted; looped while the render is longer; default silence)
//   --gain DB          scale the input file by DB (default 0)
//   --dry OUT.wav      also write the input as it was fed (stereo), for the null and level checks
//   (see render.cpp for --sr --vs --seconds --set --at --bpm --tempo --play --stop --jump --loop --lag
//    --hold2 --nobuf --tap --pulses --state --statelog --scope --params)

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

namespace tg_d {
HostBuffer tgstate(64, 1);
HostBuffer tgscope(2048, 2);
}  // namespace tg_d

#include "tg_d.cpp"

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
	for (long i = 0; i < tg_d::num_params(); ++i)
		if (name == tg_d::getparametername(s, i)) return i;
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

// a WAV file as interleaved stereo float (mono is duplicated); float32 (format 3) or 16-bit PCM
std::vector<float> read_wav(const char *path, int &sr_out) {
	FILE *f = std::fopen(path, "rb");
	if (!f) die(std::string("cannot read ") + path);
	std::vector<unsigned char> b;
	unsigned char buf[65536];
	size_t n;
	while ((n = std::fread(buf, 1, sizeof buf, f)) > 0) b.insert(b.end(), buf, buf + n);
	std::fclose(f);
	if (b.size() < 12 || std::memcmp(b.data(), "RIFF", 4) || std::memcmp(b.data() + 8, "WAVE", 4))
		die(std::string("not a WAV: ") + path);
	auto u16 = [&](size_t o) { return uint16_t(b[o] | (b[o + 1] << 8)); };
	auto u32 = [&](size_t o) { return uint32_t(b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (uint32_t(b[o + 3]) << 24)); };
	int fmt = 0, ch = 0, bits = 0;
	size_t o = 12, data = 0, dlen = 0;
	while (o + 8 <= b.size()) {
		uint32_t len = u32(o + 4);
		if (!std::memcmp(b.data() + o, "fmt ", 4)) { fmt = u16(o + 8); ch = u16(o + 10); sr_out = int(u32(o + 12)); bits = u16(o + 22); }
		if (!std::memcmp(b.data() + o, "data", 4)) { data = o + 8; dlen = std::min<size_t>(len, b.size() - data); }
		o += 8 + len + (len & 1);
	}
	if (!data || ch < 1 || ch > 2 || !((fmt == 3 && bits == 32) || (fmt == 1 && bits == 16)))
		die(std::string("unsupported WAV (float32 or 16-bit, 1-2 channels): ") + path);
	size_t frames = dlen / (size_t(bits / 8) * ch);
	std::vector<float> out(frames * 2);
	for (size_t i = 0; i < frames; ++i)
		for (int c = 0; c < 2; ++c) {
			size_t k = data + (i * ch + std::min(c, ch - 1)) * (bits / 8);
			float v;
			if (fmt == 3) std::memcpy(&v, b.data() + k, 4);
			else v = float(int16_t(u16(k))) / 32768.f;
			out[i * 2 + c] = v;
		}
	return out;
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
	bool list = false, nobuf = false;
	const char *inwav = nullptr, *dry = nullptr;
	double ingain_db = 0.0;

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
		else if (a == "--tap") tap = next();
		else if (a == "--pulses") pulses = next();
		else if (a == "--state") state = next();
		else if (a == "--statelog") statelog = next();
		else if (a == "--scope") scope = next();
		else if (a == "--params") list = true;
		else if (a == "--in") inwav = next();
		else if (a == "--gain") ingain_db = std::atof(next());
		else if (a == "--dry") dry = next();
		else if (a == "-h" || a == "--help") { std::puts("see the header of render.cpp"); return 0; }
		else if (!a.empty() && a[0] == '-') die("unknown option " + a);
		else out = argv[i];
	}

	if (nobuf) { tg_d::tgstate.dim = 0; tg_d::tgscope.dim = 0; }
	CommonState *s = (CommonState *)tg_d::create(sr, vs);
	if (list) {
		for (long i = 0; i < tg_d::num_params(); ++i) {
			t_param v; tg_d::getparameter(s, i, &v);
			std::printf("%-10s %g  [%g, %g]\n", tg_d::getparametername(s, i), v,
			            tg_d::getparametermin(s, i), tg_d::getparametermax(s, i));
		}
		return 0;
	}
	if (!out) die("no output file (render OUT.wav ...)");

	std::vector<ParamChange> changes;
	for (auto &a : sets) parse_assign(s, a, 0, changes);
	for (auto &t : ats) parse_assign(s, t.second, long(t.first * sr), changes);
	std::vector<TEvent> tev;
	for (auto &r : raw) tev.push_back({long(std::llround(r.t * sr)), r.kind, r.value, r.has});

	const int nin = int(tg_d::num_inputs());
	if (nin != 6) die("the export has " + std::to_string(nin) + " inputs, expected 6");
	const int nout = int(tg_d::num_outputs());
	if (nout != 4) die("the export has " + std::to_string(nout) + " outputs, expected 4");

	long frames = long(seconds * sr);
	std::vector<t_sample> i1(vs), i2(vs), i3(vs), i4(vs), i5(vs), i6(vs), o1(vs), o2(vs), o3(vs), o4(vs);
	t_sample *ins[6] = {i1.data(), i2.data(), i3.data(), i4.data(), i5.data(), i6.data()};
	std::vector<float> audio, dryout;
	if (inwav) {
		int isr = 0;
		audio = read_wav(inwav, isr);
		if (isr != sr) std::fprintf(stderr, "render_d: note: %s is %d Hz, rendering at %d Hz (no conversion)\n", inwav, isr, sr);
		float gk = float(std::pow(10.0, ingain_db / 20.0));
		for (auto &x : audio) x *= gk;
		if (audio.empty()) die(std::string("empty input ") + inwav);
	}
	const size_t aframes = audio.size() / 2;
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
			if (c.frame >= start && c.frame < start + vs) tg_d::setparameter(s, c.index, c.value, nullptr);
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
			if (aframes) {
				size_t ai = size_t(start + k) % aframes;
				i5[k] = audio[ai * 2];
				i6[k] = audio[ai * 2 + 1];
			} else {
				i5[k] = 0.0;
				i6[k] = 0.0;
			}
			if (dry) { dryout.push_back(float(i5[k])); dryout.push_back(float(i6[k])); }
			if (playing && bpm > 0) {
				pos += bpm / (60.0 * sr);
				if (loop1 > loop0 && pos >= loop1) pos -= (loop1 - loop0);
			}
		}
		int err = tg_d::perform(s, ins, nin, outs, nout, n);
		if (err) die("perform returned error " + std::to_string(err));
		for (long k = 0; k < n; ++k) {
			inter.push_back(float(o1[k]));
			inter.push_back(float(o2[k]));
			mono.push_back(float(o3[k]));
			if (pf && o4[k] != 0.0) std::fprintf(pf, "%ld %d\n", start + k, int(o4[k]));
		}
		if (statelog) slog.insert(slog.end(), tg_d::tgstate.data.begin(), tg_d::tgstate.data.end());
	}

	write_wav(out, inter, sr, 2);
	if (dry) write_wav(dry, dryout, sr, 2);
	if (tap) write_wav(tap, mono, sr, 1);
	if (pf) std::fclose(pf);
	if (state) write_f32(state, tg_d::tgstate.data);
	if (statelog) write_f32(statelog, slog);
	if (scope) write_f32(scope, tg_d::tgscope.data);
	tg_d::destroy(s);
	return 0;
}
