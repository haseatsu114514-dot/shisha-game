// 家シーシャの一人称の吐息。ゲーム内では計算せず透過連番だけを読む。
// Linux、g++ 14、ImageMagick 7 でリポジトリのルートから生成する。
// clang-format off
// g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 asset_sources/home-smoke/exhale.cpp -o /tmp/exhale
// OMP_NUM_THREADS=4 /tmp/exhale > /tmp/exhale.raw
// magick montage -size 192x240 -depth 8 rgba:/tmp/exhale.raw -background none -geometry +0+0 -tile 12x10 -quality 84 -define webp:alpha-quality=81 -define webp:method=6 remake/img/ui/home-exhale.webp
// clang-format on

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;

// 1 m あたりの格子点数。x は右、y は上、z は視点から奥。
constexpr int N = 122;
constexpr int W = N, H = N, D = N * 3 / 2, S = W * H, COUNT = S * D;
constexpr int FPS = 20, LEN = FPS * 6;
constexpr int width = 192, height = 240;
using Cell = float __attribute__((vector_size(16))); // air velocity (xyz), density
vector<Cell> flow(COUNT), moved(COUNT), curl(COUNT);
vector<float> rhs(COUNT), pressure(COUNT), temp(COUNT), shade(COUNT);
constexpr float dt = 1.f / (2 * FPS);
float length(Cell v) {
    return sqrtf(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}
template <class T> inline T lerp(T a, T b, float t) {
    return a + (b - a) * t;
}
template <class T> inline T sample(const T *a, float x, float y, float z) {
    int ix = int(x), iy = int(y), iz = int(z);
    const T *p = a + ix + W * iy + S * iz;
    x -= ix;
    y -= iy;
    z -= iz;
    return lerp(lerp(lerp(p[0], p[1], x), lerp(p[W], p[W + 1], x), y),
                lerp(lerp(p[S], p[S + 1], x), lerp(p[S + W], p[S + W + 1], x), y), z);
}

#define CELLS                                       \
    _Pragma("omp parallel for schedule(static)")    \
    for (int z = 1; z < D - 1; z++)                 \
        for (int y = 1; y < H - 1; y++)             \
            for (int x = 1; x < W - 1; x++)

// Follow fine filaments below the grid resolution.
vector<Cell> tracers;
float randomUnit() {
    return float(rand()) / RAND_MAX;
}

void step(float t) {
    // Semi-Lagrangian advection. The second-order correction preserves fine detail in the plume.
    CELLS {
        int i = x + W * y + S * z;
        Cell p = flow[i] * (-dt * N);
        moved[i] = sample(flow.data(), clamp(x + p[0], .01f, W - 1.01f), clamp(y + p[1], .01f, H - 1.01f),
                          clamp(z + p[2], .01f, D - 1.01f));
    }
    CELLS {
        int i = x + W * y + S * z;
        Cell p = flow[i] * (dt * N);
        Cell back = sample(moved.data(), clamp(x + p[0], .01f, W - 1.01f),
                           clamp(y + p[1], .01f, H - 1.01f), clamp(z + p[2], .01f, D - 1.01f));
        Cell vel = moved[i] + (flow[i] - back) * Cell{.36f, .36f, .36f, .48f};
        vel[3] = clamp(vel[3], 0.f, 1.f);
        flow[i] = vel;
    }
    // 移流で弱まる小さな渦を、周囲との渦度の差から補う。
    CELLS {
        int i = x + W * y + S * z;
        Cell dx = flow[i + 1] - flow[i - 1], dy = flow[i + W] - flow[i - W],
             dz = flow[i + S] - flow[i - S];
        Cell w = {dy[2] - dz[1], dz[0] - dx[2], dx[1] - dy[0], 0};
        w[3] = length(w);
        curl[i] = w;
    }
    // 口元の楕円から約3秒。立ち上がりを早く、息の終わりはゆっくり細くする。
    const float strength = min({1.f, t * 5.f, (2.87f - t) * 1.12f});
    CELLS {
        int i = x + W * y + S * z;
        Cell n = {curl[i + 1][3] - curl[i - 1][3], curl[i + W][3] - curl[i - W][3],
                  curl[i + S][3] - curl[i - S][3], 0};
        Cell w = curl[i];
        Cell cross = {n[1] * w[2] - n[2] * w[1], n[2] * w[0] - n[0] * w[2], n[0] * w[1] - n[1] * w[0], 0};
        Cell v = flow[i] + cross * (.14f * dt * N / (.002f + length(n)));
        v[1] += dt * (.47f * v[3] + .013f);
        v[0] += dt * .003f;
        v *= Cell{.979f, .989f, .991f, .996f};
        if (z < .046 * N && strength > 0) {
            float u = float(x) / N - .5f, h = float(y) / N - .4f;
            float f = clamp((1.f - (u * u + 1.52f * h * h) / .00087f) * 2.f, 0.f, 1.f);
            float speed = (1.62f + .12f * sinf(t * 11)) * strength;
            Cell jet = {-.085f + .088f * sinf(8 * t) + .085f * cosf(19 * t + u * 90),
                        .015f + .085f * cosf(t * 7) + .055f * sinf(17 * t + h * 75), 1.f, 0};
            jet *= speed;
            jet[3] = strength;
            v = lerp(v, jet, f);
        }
        flow[i] = v;
    }
    // 圧力の勾配を引いて、局所的な膨張・収縮を抑える。
    CELLS {
        int i = x + W * y + S * z;
        rhs[i] = flow[i][0] - flow[i - 1][0] + flow[i][1] - flow[i - W][1] + flow[i][2] - flow[i - S][2];
    }
    for (int k = 0; k < 14; k++) {
        CELLS {
            int i = x + W * y + S * z;
            temp[i] = (pressure[i - 1] + pressure[i + 1] + pressure[i - W] + pressure[i + W] +
                       pressure[i - S] + pressure[i + S] - rhs[i]) *
                      (1.f / 6);
        }
        pressure.swap(temp);
    }
    CELLS {
        int i = x + W * y + S * z;
        flow[i] -= Cell{pressure[i + 1] - pressure[i], pressure[i + W] - pressure[i],
                        pressure[i + S] - pressure[i], 0};
        // 手前では息の向きのわずかな変化を遅れて伝え、遠くでは部屋の流れに任せる。
        const float distance = float(z) / N;
        if (distance < .44f) {
            float t0 = t - distance * .64f;
            float sx = -.077f + .105f * sin(6 * t0) + .058f * cosf(18 * t0);
            float sy = .019f + .084f * cosf(7 * t0) - .045f * sinf(21 * t0);
            float u = float(x) / N - .5f - distance * sx, h = float(y) / N - .4f - distance * sy;
            float r = .021f + .122f * distance;
            float f = clamp((1.5f - (u * u + 1.3f * h * h) / (r * r)) * .68f, 0.f, 1.f);
            float power = min({1.f, t0 * 5.f, (2.91f - t0) * 1.15f});
            if (power > 0) {
                float speed = power * (1.8f + .14f * sinf(t0 * 11)) / (1 + distance * 4);
                Cell v = {sx + .066f * sinf(95 * h + 13 * t0), sy + .073f * cosf(100 * u + 8 * t0), 1, 0};
                v = v * speed;
                v[3] = flow[i][3];
                flow[i] = lerp(flow[i], v, f * clamp((.44f - distance) * 2.3f, 0.f, 1.f));
            }
        }
    }
    // 細い煙の筋を追う粒子。4番目の値には発生時刻を持たせる。
    for (int i = 0; i < 11500 * strength; i++) {
        float a = randomUnit() * 6.283185f, r = sqrtf(randomUnit()) * .046f;
        tracers.push_back(Cell{(.5f + r * cosf(a)) * N, (.4f + .85f * r * sinf(a)) * N,
                               (.043f + randomUnit() * .051f) * N, t});
    }
#pragma omp parallel for
    for (int i = 0; i < int(tracers.size()); i++) {
        Cell p = tracers[i];
        if (p[0] <= 0 || p[0] >= W - 1 || p[1] <= 0 || p[1] >= H - 1 || p[2] <= 0 || p[2] >= D - 1)
            continue;
        Cell v = sample(flow.data(), p[0], p[1], p[2]);
        v[3] = 0;
        tracers[i] += v * (dt * N);
    }
}

void render(float t) {
    const float ext = 20.f / N;
    // 口より上の視点から粒子を透視投影し、画素間の寄与をならす。
    float dust[height][width]{};
    for (auto p : tracers) {
        float k = width * .91f / (p[2] + 1.f);
        float x = width * .5f + (p[0] - W * .5f) * k, y = width * .284f + (H * .537f - p[1]) * k;
        if (x < 0 || x >= width - 1 || y < 0 || y >= height - 1 || p[2] < 1)
            continue;
        float amount = clamp(1.f - (t - p[3]) * .27f, 0.f, 1.f) * .008f * min(3.f, k);
        int i = int(x), j = int(y);
        x -= i;
        y -= j;
        dust[j][i] += amount * (1 - x) * (1 - y);
        dust[j][i + 1] += amount * x * (1 - y);
        dust[j + 1][i] += amount * (1 - x) * y;
        dust[j + 1][i + 1] += amount * x * y;
    }
    for (auto &row : dust)
        for (auto &f : row)
            f = min(f, 2.f);
    for (int repeat = 0; repeat < 2; repeat++) {
        for (int j = 0; j < height; j++)
            for (int i = 1; i < width - 1; i++)
                dust[j][i] = .25f * (dust[j][i - 1] + 2 * dust[j][i] + dust[j][i + 1]);
        for (int j = 1; j < height - 1; j++)
            for (int i = 0; i < width; i++)
                dust[j][i] = .25f * (dust[j - 1][i] + 2 * dust[j][i] + dust[j + 1][i]);
    }
    // Backlit from the window.
    for (int z = D - 2; z > 0; z--)
        for (int y = 1; y < H - 1; y++)
            for (int x = 1; x < W - 1; x++) {
                int i = x + W * y + S * z;
                shade[i] = (.6f * shade[i + S + W] + .4f * shade[i + S + W - 1]) + ext * flow[i][3];
            }
    // 手前から視線に沿って散乱光を積算。縁は窓の青、左側はランプの色を拾う。
    unsigned char image[height][width][4];
#pragma omp parallel for
    for (int j = 0; j < height; j++)
        for (int i = 0; i < width; i++) {
            float sx = (float(i) / width - .5f) / .91f;
            float sy = (.284f - float(j) / width) / .91f;
            float a = 0, l = 0;
            for (int z = 2; z < D - 1 && a < .996f; z++) {
                float x = W * .5f + (z + 1) * sx, y = H * .537f + (z + 1) * sy;
                if (x < 1 || x >= W - 1 || y < 1 || y >= H - 1)
                    break;
                float d = sample(flow.data(), x, y, float(z))[3] * ext;
                if (d <= .0001f)
                    continue;
                d *= min(1.f, 2.f * sqrtf(d / ext));
                float scatter = (1 - a) * (d / (1.f + .5f * d));
                float depth = sample(shade.data(), x, y, float(z));
                l += scatter * (1.f / (1.f + depth * 1.55f));
                a += scatter;
            }
            float light = clamp(l / max(.001f, a), .0f, 1.f), warm = clamp(.46f - sx, 0.f, 1.f);
            float detail = dust[j][i];
            light = clamp(light + .245f * (1 - expf(-3 * detail)) - .13f * detail - .07f * a, 0.f, 1.f);
            // 吐き始めは口元ほど濃い。吸い込んだ煙を吐き切ると、周りの空気に混ざって薄まる。
            const float near = clamp(float(j) / height, 0.f, 1.f);
            const float draw = clamp((3.65f - t) / 1.25f, 0.f, 1.f);
            const float density = 1.f + draw * (.76f + 1.12f * near);
            const float transmission = (1 - a) * expf(-detail * 1.07f);
            a = 1 - powf(clamp(transmission, 0.f, 1.f), density);
            // 厚いところは多重散乱で乳白色に。薄い縁には窓とランプの色を残す。
            float milk = clamp(a * (.66f + .18f * draw), 0.f, 1.f);
            auto p = image[j][i];
            p[0] = min(255.f, lerp(107.f + light * 123 + warm * 20, 193.f + light * 61 + warm * 7, milk));
            p[1] = min(255.f, lerp(125.f + light * 114 + warm * 8, 200.f + light * 56, milk));
            p[2] = min(255.f, lerp(154.f + light * 100 - warm * 18, 214.f + light * 48 - warm * 9, milk));
            p[3] = 255.f * clamp(a, 0.f, 1.f) * clamp((6.f - t) * .6f, 0.f, 1.f);
        }
    if (fwrite(image, sizeof(image), 1, stdout) != 1)
        std::exit(1);
}

int main() {
    for (int i = 0; i < LEN; i++) {
        step((2 * i + 1) * dt);
        step((2 * i + 2) * dt);
        render(float(i) / FPS);
        if (i % 10 == 0)
            fprintf(stderr, "frame %d\n", i);
    }
}
