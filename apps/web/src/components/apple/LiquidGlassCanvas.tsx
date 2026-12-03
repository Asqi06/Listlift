import { useEffect, useRef } from 'preact/hooks';

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Minimal Apple Silk-Light Field — calm, slow-breathing atmospheric gradients with subtle pointer tilt
const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform float uDark;

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);
    vec2 ptr = vec2((uPointer.x - 0.5) * aspect, uPointer.y - 0.5);

    float t = uTime * 0.14;

    // Two slow-drifting, wide Apple studio light planes (zero rings, zero noise jitter)
    vec2 orbA = vec2(
      -0.36 * aspect + sin(t * 0.9) * 0.14 + ptr.x * 0.06,
       0.26 + cos(t * 0.7) * 0.08 + ptr.y * 0.05
    );
    vec2 orbB = vec2(
       0.34 * aspect + cos(t * 0.75) * 0.16 - ptr.x * 0.05,
       0.18 + sin(t * 0.65) * 0.10 + ptr.y * 0.04
    );
    vec2 orbC = vec2(
       sin(t * 0.5) * 0.22,
       0.42 + cos(t * 0.6) * 0.06
    );

    float dA = exp(-dot(p - orbA, p - orbA) * 2.1);
    float dB = exp(-dot(p - orbB, p - orbB) * 2.0);
    float dC = exp(-dot(p - orbC, p - orbC) * 2.6);

    // Subtle soft studio sheen angled gently by pointer position
    float sheen = smoothstep(0.0, 1.0, 0.5 + 0.5 * sin((p.x * 1.15 - p.y * 0.85) + t * 0.85 + ptr.x * 0.35));
    sheen = pow(sheen, 3.0) * 0.08;

    // Light mode: luminous porcelain alabaster + whisper-soft sky blue & pearl mist
    vec3 lightBase = vec3(0.984, 0.984, 0.992);
    vec3 lightSky  = vec3(0.898, 0.945, 0.998);
    vec3 lightMist = vec3(0.946, 0.944, 0.994);
    vec3 lightGlow = vec3(0.996, 0.996, 1.000);

    vec3 colLight = lightBase;
    colLight = mix(colLight, lightSky,  dA * 0.72);
    colLight = mix(colLight, lightMist, dB * 0.62);
    colLight = mix(colLight, lightGlow, dC * 0.45 + sheen);

    // Dark mode: pure obsidian + quiet cool-indigo ambient light plane
    vec3 darkBase = vec3(0.000, 0.000, 0.000);
    vec3 darkSky  = vec3(0.032, 0.078, 0.148);
    vec3 darkMist = vec3(0.055, 0.058, 0.102);

    vec3 colDark = darkBase;
    colDark = mix(colDark, darkSky,  dA * 0.72);
    colDark = mix(colDark, darkMist, dB * 0.58);
    colDark += vec3(0.03, 0.05, 0.09) * sheen;

    vec3 color = mix(colLight, colDark, uDark);

    // Seamless vertical dissolve into page canvas toward bottom
    float verticalFade = smoothstep(0.04, 0.76, vUv.y);
    vec3 canvasBg = mix(lightBase, darkBase, uDark);
    color = mix(canvasBg, color, verticalFade);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export default function LiquidGlassCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = hostRef.current;
    if (!host) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reduceTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
    if (reduceMotion || reduceTransparency) return;

    let disposed = false;
    let rafId = 0;
    let renderer: any = null;

    const pointerTarget = { x: 0.5, y: 0.62 };
    const pointerCurrent = { x: 0.5, y: 0.62 };
    const startMs = performance.now();

    import('three')
      .then((THREE) => {
        if (disposed || !host) return;

        try {
          renderer = new THREE.WebGLRenderer({
            antialias: false,
            alpha: false,
            powerPreference: 'low-power',
          });
        } catch (_) {
          return;
        }

        const getHeight = () => Math.min(window.innerHeight, 860);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(window.innerWidth, getHeight());
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        host.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

        const isDark = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 1.0 : 0.0);

        const uniforms = {
          uTime: { value: 0 },
          uResolution: { value: new THREE.Vector2(window.innerWidth, getHeight()) },
          uPointer: { value: new THREE.Vector2(0.5, 0.62) },
          uDark: { value: isDark() },
        };

        const geometry = new THREE.PlaneGeometry(2, 2);
        const material = new THREE.ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          uniforms,
          depthWrite: false,
          depthTest: false,
        });
        scene.add(new THREE.Mesh(geometry, material));

        const onPointerMove = (e: PointerEvent) => {
          const h = getHeight();
          pointerTarget.x = e.clientX / Math.max(window.innerWidth, 1);
          pointerTarget.y = 1.0 - e.clientY / Math.max(h, 1);
        };

        const onResize = () => {
          if (!renderer) return;
          const w = window.innerWidth;
          const h = getHeight();
          renderer.setSize(w, h);
          uniforms.uResolution.value.set(w, h);
        };

        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('resize', onResize, { passive: true });

        const tick = () => {
          if (disposed) return;
          if (!document.hidden) {
            uniforms.uTime.value = (performance.now() - startMs) * 0.001;
            uniforms.uDark.value = isDark();

            pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.04;
            pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.04;
            uniforms.uPointer.value.set(pointerCurrent.x, pointerCurrent.y);

            renderer.render(scene, camera);
          }
          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);

        (host as any).__cleanup = () => {
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('resize', onResize);
          geometry.dispose();
          material.dispose();
          renderer?.dispose();
          if (renderer?.domElement?.parentNode) {
            renderer.domElement.parentNode.removeChild(renderer.domElement);
          }
        };
      })
      .catch(() => {});

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if ((host as any).__cleanup) {
        (host as any).__cleanup();
        delete (host as any).__cleanup;
      }
    };
  }, []);

  return (
    <div
      ref={hostRef}
      class="ll-liquid-canvas-backdrop"
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 'min(100vh, 860px)',
        pointerEvents: 'none',
        zIndex: 0,
        overflow: 'hidden',
      }}
    />
  );
}
