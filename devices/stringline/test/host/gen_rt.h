// gen_rt.h - the few gen~ operators that stringline.genexpr uses, for genexpr2cpp.py. Not Max code.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <vector>
struct G {
	double v = 0;
	G() {}
	G(double x) : v(x) {}
	explicit operator bool() const { return v != 0; }
	G& operator+=(G o) { v += o.v; return *this; }
	G& operator-=(G o) { v -= o.v; return *this; }
	G& operator*=(G o) { v *= o.v; return *this; }
};
inline G operator+(G a, G b) { return a.v + b.v; }
inline G operator-(G a, G b) { return a.v - b.v; }
inline G operator-(G a) { return -a.v; }
inline G operator*(G a, G b) { return a.v * b.v; }
inline G operator/(G a, G b) { return b.v == 0 ? 0 : a.v / b.v; }
// as genlib's safemod: from twice the divisor on it goes through a rounded division, so it is not exact
inline G operator%(G a, G b) {
	double m = std::fabs(b.v), f = a.v;
	if (m <= 2.220446049250313e-16) return 0;
	if (f >= m) {
		if (f >= 2 * m) { double d = f / m; f = (d - (double)(int64_t)d) * m; } else f -= m;
	} else if (f <= -m) {
		if (f <= -2 * m) { double d = f / m; f = (d - (double)(int64_t)d) * m; } else f += m;
	}
	return f;
}
#define GEN_CMP(op) inline G operator op(G a, G b) { return (a.v op b.v) ? 1.0 : 0.0; }
GEN_CMP(<) GEN_CMP(>) GEN_CMP(<=) GEN_CMP(>=) GEN_CMP(==) GEN_CMP(!=)
inline G operator&&(G a, G b) { return (a.v != 0 && b.v != 0) ? 1.0 : 0.0; }
inline G operator||(G a, G b) { return (a.v != 0 || b.v != 0) ? 1.0 : 0.0; }
inline G operator!(G a) { return a.v == 0 ? 1.0 : 0.0; }
#define GEN_F1(n, e) inline G n(G x) { double a = x.v; return (e); }
GEN_F1(floor, std::floor(a)) GEN_F1(ceil, std::ceil(a)) GEN_F1(round, std::round(a)) GEN_F1(abs, std::fabs(a))
GEN_F1(sqrt, std::sqrt(a)) GEN_F1(exp, std::exp(a)) GEN_F1(exp2, std::exp2(a)) GEN_F1(log2, std::log2(a)) GEN_F1(tanh, std::tanh(a))
GEN_F1(sin, std::sin(a)) GEN_F1(cos, std::cos(a))
GEN_F1(fixnan, std::isfinite(a) ? a : 0.0) GEN_F1(fixdenorm, std::fabs(a) < 1e-300 ? 0.0 : a)
inline G max(G a, G b) { return std::max(a.v, b.v); }
inline G min(G a, G b) { return std::min(a.v, b.v); }
inline G pow(G a, G b) { double r = std::pow(a.v, b.v); return std::isfinite(r) ? r : 0.0; }
inline G clamp(G x, G a, G b) { return std::min(std::max(x.v, a.v), b.v); }
inline G clip(G x, G a, G b) { return clamp(x, a, b); }
inline G mtof(G a) { return 440 * std::exp2((a.v - 69) / 12); }
inline G mix(G a, G b, G t) { return a.v + (b.v - a.v) * t.v; }
template <class... T> G selector(G i, T... xs) {
	G a[] = {G(xs)...};
	int k = (int)std::floor(i.v);
	return (k < 1 || k > (int)sizeof...(xs)) ? G(0) : a[k - 1];
}
const double pi = M_PI, twopi = 2 * M_PI;
struct ParamT {
	double v, lo, hi;
	ParamT(double d, double a, double b) : v(d), lo(a), hi(b) {}
	void set(double x) { v = std::min(std::max(x, lo), hi); }
	operator G() const { return G(v); }
};
#define PARAM_OP(op) \
	inline G operator op(const ParamT& a, G b) { return G(a.v) op b; } \
	inline G operator op(G a, const ParamT& b) { return a op G(b.v); } \
	inline G operator op(const ParamT& a, const ParamT& b) { return G(a.v) op G(b.v); }
PARAM_OP(+) PARAM_OP(-) PARAM_OP(*) PARAM_OP(/) PARAM_OP(<) PARAM_OP(>) PARAM_OP(<=) PARAM_OP(>=) PARAM_OP(==) PARAM_OP(!=)
template <class T> struct Store {
	long n, c;
	std::vector<T> d;
	Store(long a, long b) : n(a), c(b), d(a * b) {}
	void resize(long a, long b) { n = a; c = b; d.assign(a * b, T(0)); }
};
template <class T> G peek(const Store<T>& s, G i, G ch) {
	long k = (long)std::floor(i.v), c = (long)std::floor(ch.v);
	return (k < 0 || k >= s.n || c < 0 || c >= s.c) ? 0.0 : (double)s.d[c * s.n + k];
}
template <class T> void poke(Store<T>& s, G v, G i, G ch, G = 0) {
	long k = (long)std::floor(i.v), c = (long)std::floor(ch.v);
	if (k >= 0 && k < s.n && c >= 0 && c < s.c) s.d[c * s.n + k] = (T)v.v;
}
