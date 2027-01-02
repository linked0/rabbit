import * as THREE from "three";
import { canvasTexture } from "./art";
import { SHORELINE } from "./ground";

// Cover the island plus 48 m of open water on each side. Each metre out from
// the shore is another contour. The same texture drives the depth and surf.
function distances() {
  const map = canvasTexture(256, 304, (g) => {
    g.setTransform(1, 0, 0, 1, 256, 448);
    g.fillStyle = "white";
    g.fillRect(-256, -448, 512, 608);
    g.beginPath();
    for (const [x, z] of SHORELINE) g.lineTo(x, z);
    for (let d = 48; d > 0; d--) {
      const v = Math.round(((d - 0.5) / 48) * 255);
      g.lineWidth = d * 2;
      g.strokeStyle = `rgb(${v},${v},${v})`;
      g.stroke();
    }
  });
  map.colorSpace = THREE.NoColorSpace;
  map.flipY = false;
  map.anisotropy = 1;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  return map;
}

// Two independent channels of tileable, mipmapped noise. The mip levels
// soften ripples as they recede instead of letting the horizon flicker.
function ripples() {
  let seed = 31;
  const pixels = Uint8Array.from({ length: 128 * 128 * 2 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 256);
  const map = new THREE.DataTexture(pixels, 128, 128, THREE.RGFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

/** One opaque draw for the sea, breakers and the wake of the passing liner. */
export function ocean(along: number[]) {
  const shore = distances(), noise = ripples();
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    coast: { value: shore }, waves: { value: noise },
    time: { value: 0 }, night: { value: 0 },
    course: { value: new THREE.Vector2(...along) }, ship: { value: new THREE.Vector2() },
  };
  const material = new THREE.ShaderMaterial({
    fog: true, uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 seaPoint;
      void main() {
        seaPoint = (modelMatrix * vec4(position, 1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(seaPoint, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 seaPoint;
      uniform sampler2D coast, waves;
      uniform vec2 course, ship;
      uniform float time, night;
      void main() {
        vec2 p = seaPoint.xz;
        vec3 view = normalize(cameraPosition - seaPoint);
        float depth = 48. * texture2D(coast, (p + vec2(256., 448.)) / vec2(512., 608.)).r;

        // Slow swells, shorter crossing waves and wind on their crests.
        vec2 swell = texture2D(waves, (p + time * vec2(.42, .7)) * vec2(.00085, .0016)).rg - .5;
        vec2 wave = texture2D(waves, (p + swell * 2. + time * vec2(-.4, .52)) * vec2(.0025, .008)).rg - .5;
        vec2 wind = texture2D(waves, (p + wave * .3 + time * vec2(.24, .18)) * vec2(.009, .038)).rg - .5;
        float ridge = .55 * wave.x + .45 * wind.x + .18 * swell.y;
        float bed = depth + 7. * swell.x + 2. * wave.y;
        vec3 shoal = mix(vec3(.21, .87, .68), vec3(.023, .56, .58), smoothstep(0., 14., bed));
        vec3 water = mix(shoal, vec3(.018, .21, .47), smoothstep(7., 46., bed));
        water *= 1. + .22 * swell.y + .24 * ridge;
        water *= mix(vec3(1.), vec3(.21, .2, .36), night);

        // Horizontal flashes of light get brighter towards the sun or moon.
        vec2 lightDir = mix(normalize(vec2(-45., 26.)), normalize(vec2(.12, -1.)), night);
        float glare = smoothstep(.36, 1., dot(-view.xz, lightDir));
        float sparkle = smoothstep(.35 - glare * .12, .43 - glare * .09, ridge);
        vec3 sky = mix(vec3(.55, .84, .97), vec3(.065, .11, .25), night);
        water = mix(water, sky, .42 * (1. - smoothstep(.01, .18, view.y)) + .12 * smoothstep(.1, .3, ridge));

        // Breakers roll towards the dry sand and dissolve into lace.
        float d = depth + swell.x * 1.7 + wave.y * .94 + wind.y * .44;
        float tide = sin(time * 1.22 + swell.y * 3.);
        float foam = 1. - smoothstep(.05, 1.22, d - .46 * tide);
        float crest = sin(.98 * d + time * 1.64 + swell.y);
        foam += (1. - smoothstep(1., 10., d)) * smoothstep(.72, 1., crest) * (.62 + wind.x);

        // Narrow bow waves fan out from the hull. Prop wash starts at the stern.
        vec2 delta = p - ship;
        float aft = 39. - dot(delta, course);
        float side = abs(dot(delta, vec2(-course.y, course.x)));
        float span = min(aft * .55, 5.5) + max(0., aft - 10.) * .14;
        float trail = smoothstep(0., 5., aft) * (1. - smoothstep(48., 132., aft));
        float bow = 1. - smoothstep(.1, 2.6, abs(side - span + wave.x * 2.5 + wind.y));
        float wash = smoothstep(68., 78., aft) * (1. - smoothstep(0., 12., side));
        float hull = smoothstep(0., 10., aft) * (1. - smoothstep(71., 76., aft));
        water *= 1. - .39 * (1. - smoothstep(5., 9., side)) * hull;
        water += night * hull * (1. - smoothstep(5., 16., side)) * smoothstep(.07, .34, ridge) * vec3(.34, .15, .03);
        foam += trail * (bow + wash) * (.64 + wave.y + wind.y);
        vec3 light = mix(vec3(1., .99, .89), vec3(.36, .58, .86), night);
        water = mix(water, light, clamp(foam + sparkle * (.57 + .35 * glare), 0., .96));
        gl_FragColor = vec4(water, 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return { material, uniforms, dispose: () => { material.dispose(); shore.dispose(); noise.dispose(); } };
}
