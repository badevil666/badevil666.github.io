export const vert = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const common = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
uniform vec4 uFig; // x, base y, z, height
uniform float uTextOn;
uniform vec3 uCam;
uniform float uPitch, uYaw, uAspect, uFov, uTime;
uniform vec3 uSun, uZenith, uHorizon, uSunCol, uShade;

vec3 rayDir(vec2 uv){
  vec2 n = (uv * 2. - 1.) * vec2(uAspect, 1.) * uFov;
  vec3 d = normalize(vec3(n, 1.));
  float cp = cos(uPitch), sp = sin(uPitch);
  d = vec3(d.x, d.y * cp + d.z * sp, d.z * cp - d.y * sp);
  float cy = cos(uYaw), sy = sin(uYaw);
  return vec3(d.x * cy + d.z * sy, d.y, d.z * cy - d.x * sy);
}`;

/** Pass 1, low resolution: ray-marched cloud letters and the cloud deck. Premultiplied output. */
export const cloudFrag = /* glsl */ `
${common}
uniform sampler3D uNoise;
uniform sampler2D uText, uClear;
uniform vec3 uTextPos;
uniform vec2 uTextSize;
uniform int uSteps;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outBack;

float textDensity(vec3 p){
  vec3 q = p - uTextPos;
  vec2 uv = q.xy / uTextSize + .5;
  if(uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  vec3 w = vec3(uTime * .035, uTime * .012, 0.);
  float n = texture(uNoise, p * .55 + w).r;
  float f = texture(uNoise, p * 1.7 - w).r;
  // Bend the lookup a little so the edges billow instead of tracing the font.
  uv += (vec2(n, f) - .5) * vec2(.012, .026);
  float m = texture(uText, uv).r;
  float gone = texture(uClear, uv).r;
  float z = 1. - pow(abs(q.z) / .42, 2.);
  float body = m * 1.55 * clamp(z, 0., 1.);
  float d = body - .42 - (1. - n) * .36 - (1. - f) * .2 - gone * 1.5;
  return clamp(d * 4.5, 0., 1.) * uTextOn;
}

float deckDensity(vec3 p, bool detail){
  float h = p.y / 1.25;
  if(h < 0. || h > 1.) return 0.;
  vec3 w = vec3(uTime * .012, 0., uTime * .006);
  float cov = texture(uNoise, vec3(p.x, 0.3, p.z) * .045 + w).r;
  float n = texture(uNoise, p * .15 + w).r;
  float grad = smoothstep(0., .12, h) * smoothstep(1., .3, h);
  // A bank of cloud gathers where Tom leans
  vec2 q = vec2((p.x - uFig.x + uFig.w * .12) / (uFig.w * .62), (p.z - uFig.z + .35) / .75);
  float bank = exp(-dot(q, q)) * uTextOn;
  float d = (cov * .75 + n * .75) * grad - .46;
  d = max(d, bank * 1.7 * smoothstep(1.26, .7, p.y) - .22 - (1. - n) * .55);
  if(detail) d -= (1. - texture(uNoise, p * .62 + w * 2.).r) * .16;
  return clamp(d * 5., 0., 1.);
}

float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }

vec3 light(vec3 rd, float occ, float dens){
  float lit = exp(-occ * 2.1);
  float rim = pow(max(dot(rd, uSun), 0.), 8.);
  return mix(uShade, uSunCol, lit * .92 + .05) + uSunCol * rim * lit * (1. - dens) * .35;
}

void main(){
  vec3 rd = rayDir(vUv), ro = uCam;
  float jit = ign(gl_FragCoord.xy + mod(floor(uTime * 24.), 8.) * 5.588);
  vec3 col = vec3(0.); float T = 1.;

  // Letters
  if(uTextOn > .01){
    float t0 = (uTextPos.z - .42 - ro.z) / rd.z, t1 = (uTextPos.z + .42 - ro.z) / rd.z;
    if(t0 > 0.){
      const int N = 22;
      float dt = (t1 - t0) / float(N), t = t0 + dt * jit;
      for(int i = 0; i < N; i++){
        vec3 p = ro + rd * t;
        float d = textDensity(p);
        if(d > .01){
          float occ = textDensity(p + uSun * .16) * .55 + textDensity(p + uSun * .38) * .5 + max(0., .1 - (p.y - uTextPos.y) / uTextSize.y) * .3;
          float a = 1. - exp(-d * dt * 11.);
          col += T * a * light(rd, occ, d);
          T *= 1. - a;
          if(T < .02) break;
        }
        t += dt;
      }
    }
  }

  // Cloud deck, a slab from y=0 to y=1.25
  float tEnter = 0., tExit = 46.;
  if(abs(rd.y) > .0005){
    float a = -ro.y / rd.y, b = (1.25 - ro.y) / rd.y;
    tEnter = max(0., min(a, b)); tExit = min(46., max(a, b));
  } else if(ro.y < 0. || ro.y > 1.25) tExit = -1.;

  vec3 letters = col; float lettersT = T;
  col = vec3(0.); T = 1.;
  float tFig = (uFig.z - ro.z) / rd.z;
  bool behind = false;

  if(tExit > tEnter){
    float span = tExit - tEnter;
    for(int i = 0; i < uSteps; i++){
      // Steps grow with distance, so near clouds stay crisp
      float u0 = (float(i) + jit) / float(uSteps);
      float t = tEnter + span * u0 * u0;
      float dt = span * 2. * u0 / float(uSteps);
      // Everything past the figure goes on its own layer
      if(!behind && t > tFig){ behind = true; outColor = vec4(col, 1. - T); col = vec3(0.); T = 1.; }
      vec3 p = ro + rd * t;
      float d = deckDensity(p, t < 16.);
      if(d > .01){
        float occ = deckDensity(p + uSun * .22, false) * .6 + deckDensity(p + uSun * .6, false) * .7 + (1. - p.y / 1.25) * .45;
        vec3 c = light(rd, occ, d);
        c = mix(c, uHorizon, 1. - exp(-t * .045));
        float a = 1. - exp(-d * dt * 3.2);
        a *= smoothstep(46., 26., t);
        col += T * a * c;
        T *= 1. - a;
        if(T < .02) break;
      }
    }
  }
  if(!behind){ outColor = vec4(col, 1. - T); col = vec3(0.); T = 1.; }
  outBack = vec4(letters + col * lettersT, 1. - T * lettersT);
}`;

/** Pass 2, full resolution: sky, hills, water, shore, stars, then the clouds on top. */
export const sceneFrag = /* glsl */ `
${common}
uniform sampler2D uClouds, uCloudsBack, uShore, uTom;
out vec4 outColor;
uniform vec3 uHill, uWater;
uniform float uNight, uFog, uDim;
const float WATER = -4.;

float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float ridge(float x){ return n1(x) * .55 + n1(x * 2.3 + 7.) * .27 + n1(x * 5.1 + 3.) * .12 + n1(x * 12. + 1.) * .06; }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

vec3 sky(vec3 d){
  float y = max(d.y, 0.);
  vec3 c = mix(uHorizon, uZenith, 1. - exp(-y * 3.4));
  float s = max(dot(d, uSun), 0.);
  c += uSunCol * (pow(s, 7.) * .16 + pow(s, 60.) * .3 + smoothstep(.9988, .9994, s) * 1.2 * (1. - uNight));
  if(uNight > .01){
    vec2 g = vec2(atan(d.x, d.z), asin(clamp(d.y, -1., 1.))) * 70.;
    vec2 id = floor(g), f = fract(g) - .5;
    float r = h2(id);
    vec2 o = vec2(h2(id + 3.1), h2(id + 9.7)) * .6 - .3;
    float tw = .7 + .3 * sin(uTime * (1. + r * 3.) + r * 40.);
    c += step(.78, r) * smoothstep(.13, 0., length(f - o)) * tw * (.25 + pow(r, 12.)) * uNight * smoothstep(.02, .3, d.y);
  }
  return c;
}

// Hills and shoreline are upright planes at fixed distances, so descending gives true parallax.
vec3 land(vec3 c, vec3 ro, vec3 d){
  float az = d.x / max(d.z, .001), el = d.y / max(d.z, .001);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float dist = 42. - fi * 9.;
    float top = WATER + (3.4 - fi * .72) * (.35 + ridge(az * (2.2 + fi * 1.1) + fi * 13.7) * 1.05);
    float e = (top - ro.y) / dist, b = (WATER - ro.y) / dist;
    float px = .0009;
    float m = smoothstep(px, -px, el - e) * step(b, el);
    vec3 hc = mix(uHill, uHorizon, .68 - fi * .17);
    hc = mix(hc, uHorizon, .35 * smoothstep(e, b, el)); // mist in the valleys
    c = mix(c, hc, m);
  }
  float D = 9.;
  float y = (el * D + ro.y - WATER) / 2.3;
  if(y > 0. && y < 1.){
    vec2 uv = vec2(az / 2.6 + .5, y);
    vec2 s = texture(uShore, uv).rg;
    c = mix(c, uHill * .32, s.r);
    c += vec3(1., .68, .3) * s.g * (.2 + uNight * 1.3);
  }
  return c;
}

void main(){
  vec3 rd = rayDir(vUv), ro = uCam;
  vec3 c;
  float shoreEl = (WATER - ro.y) / 9.;
  float el = rd.y / max(rd.z, .001);
  if(el > shoreEl){
    c = land(sky(rd), ro, rd);
    if(rd.y < 0.){
      float t = (WATER - ro.y) / rd.y;
      float farEl = (WATER - ro.y) / 15.;
      if(el < farEl){
        // Open water between the shore and the first hills
        vec3 r = normalize(vec3(rd.x, -rd.y, rd.z));
        vec3 w = mix(uWater, sky(r), .55);
        float az = rd.x / max(rd.z, .001);
        float y = (el * 9. + ro.y - WATER) / 2.3;
        vec2 s = texture(uShore, vec2(az / 2.6 + .5, y)).rg;
        c = mix(w, uHill * .32, s.r) + vec3(1., .68, .3) * s.g * (.2 + uNight * 1.3);
        c = mix(c, uHorizon, .25 * (1. - exp(-t * .02)));
      }
    }
  } else {
    float t = (WATER - ro.y) / rd.y;
    vec3 p = ro + rd * t;
    float rip = (n1(p.z * 5. + n1(p.x * 1.6 + uTime * .3) * 4. - uTime * .55) - .5)
              + (n1(p.z * 13. + p.x * 2.2 + uTime * .9) - .5) * .5;
    float amp = .05 / (1. + t * .12);
    vec3 r = normalize(vec3(rd.x + rip * amp * .4, -rd.y + rip * amp, rd.z));
    r.y = abs(r.y);
    vec3 mirror = land(sky(r), vec3(ro.x, 2. * WATER - ro.y + (ro.y - WATER) * 2. , ro.z), r);
    float fres = mix(.32, .9, pow(1. - clamp(-rd.y, 0., 1.), 4.));
    c = mix(uWater, mirror, fres);
    c += uSunCol * pow(max(dot(r, uSun), 0.), 90.) * .5;
    c = mix(c, uHorizon, (1. - exp(-t * .02)) * .6);
  }
  // From above the deck, the ground is only a hint through haze
  c = mix(c, uHorizon * vec3(.86, .93, .98), smoothstep(.2, 1.3, ro.y) * .93 * smoothstep(.0, -.05, rd.y));
  vec4 bk = texture(uCloudsBack, vUv);
  c = c * (1. - bk.a) + bk.rgb;
  if(uTextOn > .01){
    vec3 fp = ro + rd * ((uFig.z - ro.z) / rd.z);
    vec2 fuv = vec2((fp.x - uFig.x) / (uFig.w * .98) + .5, (fp.y - uFig.y) / uFig.w);
    if(fuv.x > 0. && fuv.x < 1. && fuv.y > 0. && fuv.y < 1.){
      vec4 tom = textureLod(uTom, fuv, 0.);
      vec3 tc = mix(tom.rgb, uHorizon, .04 + .2 * smoothstep(.3, .05, fuv.y));
      c = mix(c, tc, tom.a * uTextOn);
    }
  }
  vec4 cl = texture(uClouds, vUv);
  c = c * (1. - cl.a) + cl.rgb;
  c = mix(c, uSunCol * .97, uFog);
  c *= 1. - uDim * smoothstep(1., .1, vUv.x);
  c += (h2(gl_FragCoord.xy) - .5) / 190.;
  outColor = vec4(c, 1.);
}`;
