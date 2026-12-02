/* Round-3 micro-benchmark of the user's rule (devices/automata/docs/prototypes-round3.md T2).
 * One whole-grid generation, mixed edges via index maps, rule NW6, uint8 cells, double buffer.
 * Prints "N ns_per_gen_median ns_per_gen_min" for each grid size. Not gen~: a C reference only.
 * Build: clang -O2 r3_bench.c -o r3_bench
 */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static double now_ns(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e9 + t.tv_nsec;
}

static int cmp(const void *a, const void *b) {
    double x = *(const double *)a, y = *(const double *)b;
    return (x > y) - (x < y);
}

int main(void) {
    int sizes[] = {32, 64, 96, 128, 160};
    for (int si = 0; si < 5; si++) {
        int n = sizes[si];
        uint8_t *g = malloc(n * n), *b = malloc(n * n);
        int *L = malloc(n * sizeof(int)), *R = malloc(n * sizeof(int));
        int dist = n / 6 > 1 ? n / 6 : 2;
        for (int i = 0; i < n; i++) {
            L[i] = i > 0 ? i - 1 : i;
            R[i] = i < n - 1 ? i + 1 : 0;
        }
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++) g[i * n + j] = (i % dist == 0 || j % dist == 0) ? 0 : 1;
        int reps = 2000000 / (n * n) + 50;
        double t[41];
        volatile int sink = 0;
        for (int rep = 0; rep < 41; rep++) {
            double t0 = now_ns();
            for (int k = 0; k < reps; k++) {
                for (int i = 0; i < n; i++) {
                    const uint8_t *rt = g + L[i] * n, *rc = g + i * n, *rb = g + R[i] * n;
                    uint8_t *o = b + i * n;
                    for (int j = 0; j < n; j++) {
                        int l = L[j], r = R[j];
                        int s = rt[l] + rt[j] + rt[r] + rc[l] + rc[r] + rb[l] + rb[j] + rb[r];
                        int cur = rc[j], ref = rt[l];
                        o[j] = cur ? (s >= 6 || ref) : !ref;
                    }
                }
                uint8_t *tmp = g; g = b; b = tmp;
            }
            t[rep] = (now_ns() - t0) / reps;
            sink += g[n + 1];
        }
        qsort(t, 41, sizeof(double), cmp);
        printf("%d %.1f %.1f\n", n, t[20], t[0]);
        free(g); free(b); free(L); free(R);
    }
    return 0;
}
