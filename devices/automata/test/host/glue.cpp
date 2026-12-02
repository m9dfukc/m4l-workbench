// C interface for check_engine.py (ctypes). Built together with the translated engine.
#include "engine.h"
extern "C" {
Engine* eng_new(double sr) {
	auto* e = new Engine;
	e->samplerate = sr;
	e->cakept.resize(25600, 2);
	e->caimg.resize(25600, 2);
	e->capub.resize(76800, 1);
	e->cahead.resize(16, 1);
	return e;
}
void eng_free(Engine* e) { delete e; }
int eng_set(Engine* e, const char* k, double v) {
	try { e->set(k, v); } catch (...) { return 1; }
	return 0;
}
void eng_kept(Engine* e, const float* f, int ch) { std::copy(f, f + 25600, e->cakept.d.begin() + 25600 * ch); }
void eng_img(Engine* e, const float* f, int ch) { std::copy(f, f + 25600, e->caimg.d.begin() + 25600 * ch); }
void eng_field(Engine* e, double* out) { for (int i = 0; i < 25600; i++) out[i] = e->g.d[(size_t)(e->cur_h.v) * 25600 + i]; }
void eng_age(Engine* e, double* out) { for (int i = 0; i < 25600; i++) out[i] = e->ages.d[(size_t)(e->cur_h.v) * 25600 + i]; }
// the sounding table, with the rest of its mean taken off as the read does
void eng_table(Engine* e, double* out) {
	double ofs = e->act_h.v > 0.5 ? e->ofs1_h.v : e->ofs0_h.v;
	for (int i = 0; i < 25600; i++) out[i] = e->tab.d[(size_t)(e->act_h.v) * 25600 + i] - ofs;
}
double eng_gain(Engine* e) { return e->lim_h.v; }
double eng_hit(Engine* e) { return e->hsince_h.v; }
void eng_wipe(Engine* e) { std::fill(e->g.d.begin(), e->g.d.end(), 0.0); }
void eng_pub(Engine* e, float* out) { std::copy(e->capub.d.begin(), e->capub.d.end(), out); }
void eng_head(Engine* e, float* out) { std::copy(e->cahead.d.begin(), e->cahead.d.end(), out); }
double eng_gen(Engine* e) { return e->gcount_h.v; }
double eng_snaps(Engine* e) { return e->scount_h.v; }
// in: 4 rows of n, out: 4 rows of n
void eng_run(Engine* e, const double* in, double* out, long n) {
	for (long i = 0; i < n; i++) {
		for (int c = 0; c < 4; c++) e->in_[c + 1] = in[c * n + i];
		e->tick();
		for (int c = 0; c < 4; c++) out[c * n + i] = e->out_[c + 1].v;
	}
}
}
