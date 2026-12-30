/** Earth and atmosphere shaders. Output is already tone mapped and sRGB encoded: no colorspace chunk here. */
export const vert = /* glsl */ `
varying vec2 vUv;
varying vec3 vP;
void main() {
  vUv = uv;
  vP = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`

export const globeFrag = /* glsl */ `
uniform sampler2D day, night, brc, wat;
uniform vec3 sun, cam;
varying vec2 vUv;
varying vec3 vP;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 out_(vec3 c) { return pow(aces(c), vec3(1. / 2.2)); }
void main() {
  vec3 N = normalize(vP), V = normalize(cam - vP);
  vec3 E = normalize(cross(vec3(0, 1, 0), N)), No = cross(N, E);
  vec2 px = vec2(1. / 4096., 1. / 2048.) * 1.2;
  float h = texture2D(brc, vUv).r,
    hx = texture2D(brc, vUv + vec2(px.x, 0)).r - texture2D(brc, vUv - vec2(px.x, 0)).r,
    hy = texture2D(brc, vUv + vec2(0, px.y)).r - texture2D(brc, vUv - vec2(0, px.y)).r;
  vec3 d = texture2D(day, vUv).rgb;
  float sea = smoothstep(.35, .65, texture2D(wat, vUv).r) * (1. - smoothstep(.45, .7, d.r));
  vec3 n = normalize(N - (E * hx + No * hy) * 2.6 * (1. - sea));
  float g = dot(N, sun), dl = max(dot(n, sun), 0.), term = smoothstep(-.12, .16, g);
  vec3 tan_ = normalize(sun - N * g);
  vec2 so = vec2(dot(tan_, E) / max(.25, cos(asin(clamp(N.y, -1., 1.)))), dot(tan_, No)) * .0022;
  float cl = smoothstep(.22, .95, texture2D(brc, vUv).b), sh = smoothstep(.22, .95, texture2D(brc, vUv + so).b);
  vec3 land = pow(d, vec3(1.05)) * vec3(1.08, 1.02, .94);
  float sl = smoothstep(.10, .45, d.g);
  vec3 ocean = mix(vec3(.006, .022, .062), vec3(.012, .085, .13), sl);
  vec3 al = mix(land, ocean, sea);
  vec3 warm = mix(vec3(1., .42, .18), vec3(1., .97, .92), smoothstep(0., .35, g));
  vec3 c = al * dl * warm * 2.5 * (1. - .62 * sh) * term + al * .03 * term;
  vec3 H = normalize(sun + V);
  float nh = max(dot(N, H), 0.);
  float fr = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
  c += sea * warm * (pow(nh, 14.) * .055 + pow(nh, 60.) * .10) * term * (1. - cl);
  c += sea * vec3(.10, .22, .45) * fr * term * .6;
  vec3 cc = vec3(1.) * warm * (max(g, 0.) * 2.05 + .03) * (.72 + .28 * cl);
  c = mix(c, cc * term, cl * .93);
  vec3 nt = pow(texture2D(night, vUv).rgb, vec3(1.35)) * vec3(1.5, 1.02, .55) * 2.6;
  c += nt * (1. - smoothstep(-.16, .03, g)) * (1. - .75 * cl);
  float rim = pow(1. - max(dot(N, V), 0.), 2.6);
  c = mix(c, vec3(.17, .42, 1.) * 1.15 * smoothstep(-.18, .35, g), rim * .55 * smoothstep(-.25, .1, g));
  gl_FragColor = vec4(out_(c), 1.);
}`

export const atmoFrag = /* glsl */ `
uniform vec3 sun, cam;
varying vec3 vP;
varying vec2 vUv;
void main() {
  vec3 D = normalize(vP - cam);
  float b = length(cross(cam, D));
  float h = max(b - 1., 0.);
  vec3 P = cam - D * dot(cam, D);
  float g = dot(normalize(P), sun);
  float a = exp(-h / .0095) * .95 + exp(-h / .024) * .12;
  vec3 col = mix(vec3(1., .38, .12), vec3(.22, .50, 1.), smoothstep(-.12, .28, g));
  a *= smoothstep(-.28, .32, g);
  a *= 1. - smoothstep(.06, .11, h);
  gl_FragColor = vec4(pow(col * a * 1.25, vec3(1. / 1.6)), 1.);
}`
