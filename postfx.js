// Commercial-grade HDR post-processing pipeline (Selective UnrealBloom + ACESFilmic + split-tone grading).
// Falls back seamlessly to direct renderer.render() if addons or HalfFloat FBOs are unavailable.
import * as T from 'three';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uDawn: { value: 0 },
    uHurt: { value: 0 },
    uParry: { value: 0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uDawn;
    uniform float uHurt;
    uniform float uParry;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // Subtle S-curve contrast lift
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.16);

      // Dark-fantasy split toning: cool teal-slate shadows, warm amber highlights
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = mix(vec3(0.88, 0.96, 1.08), vec3(0.98, 0.94, 0.92), uDawn);
      vec3 hiTint = mix(vec3(1.07, 1.01, 0.92), vec3(1.12, 1.03, 0.88), uDawn);
      col *= mix(shadowTint, hiTint, smoothstep(0.08, 0.78, luma));

      // Gentle saturation boost for warm fires & cool moonlight
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l2), col, 1.09);

      // Soft cinematic vignette (pairs gently with CSS #vignette without double-crushing corners)
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * 0.38;
      col *= clamp(vig, 0.62, 1.0);

      // Combat feedback tint
      col = mix(col, col * vec3(1.25, 0.72, 0.68), uHurt * 0.55);
      col = mix(col, col + vec3(0.18, 0.14, 0.06), uParry * 0.45);

      // Whisper-fine film grain to eliminate 8-bit fog banding
      float grain = (rand(vUv * 512.0 + fract(uTime * 13.7)) - 0.5) * 0.016;
      col = clamp(col + grain, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export async function createPostFX(renderer, scene, camera) {
  let composer = null;
  let bloomPass = null;
  let gradePass = null;
  let enabled = true;

  try {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'),
      import('three/addons/postprocessing/OutputPass.js')
    ]);

    const size = renderer.getSize(new T.Vector2());
    const dpr = renderer.getPixelRatio();
    const gl = renderer.getContext();
    let isSoft = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      isSoft = /swiftshader|llvmpipe|software|basic render/i.test(rName);
    } catch {}
    const msaa = renderer.capabilities.isWebGL2 && !isSoft ? Math.min(2, renderer.capabilities.maxSamples || 0) : 0;
    const rt = new T.WebGLRenderTarget(
      Math.max(2, Math.floor(size.x * dpr)),
      Math.max(2, Math.floor(size.y * dpr)),
      { type: T.HalfFloatType, samples: msaa }
    );
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    // Half-resolution selective HDR bloom (refined threshold so flames keep rich orange-gold structure)
    bloomPass = new UnrealBloomPass(
      new T.Vector2(Math.max(2, Math.floor(size.x * 0.5)), Math.max(2, Math.floor(size.y * 0.5))),
      0.28,
      0.48,
      1.15
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    gradePass = new ShaderPass(GradeShader);
    composer.addPass(gradePass);
  } catch (err) {
    console.warn('Post-processing unavailable, falling back to direct render:', err);
    composer = null;
  }

  return {
    isActive: () => Boolean(composer && enabled),
    setEnabled(val) {
      enabled = Boolean(val);
    },
    setSize(w, h) {
      if (!composer) return;
      const dpr = renderer.getPixelRatio();
      composer.setPixelRatio(dpr);
      composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5)));
    },
    render(time, dawn = 0, hurt = 0, parry = 0) {
      if (composer && enabled) {
        if (gradePass) {
          gradePass.uniforms.uTime.value = time;
          gradePass.uniforms.uDawn.value = dawn;
          gradePass.uniforms.uHurt.value = hurt;
          gradePass.uniforms.uParry.value = parry;
        }
        if (bloomPass) {
          bloomPass.strength = 0.28 + dawn * 0.06;
        }
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    }
  };
}
