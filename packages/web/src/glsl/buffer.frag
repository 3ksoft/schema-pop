precision highp float;
uniform float u_frame;
uniform vec2 u_resolution;
uniform sampler2D u_backbuffer;

// --- PARAMETRY DO REGULACJI ---
const float ROT_SPEED     = 0.5;
const float ZOOM_STRENGTH = 2.0;
const float BURST_TIME    = 300.0;

const vec3 RED     = vec3(0.914, 0.098, 0.059);
const vec3 GOLD    = vec3(0.976, 0.863, 0.361);

mat2 rot(float a) { float s=sin(a), c=cos(a); return mat2(c, -s, s, c); }

// Prosta funkcja losująca
float hash(float n) { return fract(sin(n) * 43758.5453123); }

void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float t = u_frame * 0.0166;

    float rotation = (0.12 * sin(t * 0.3) + 0.05 * cos(t * 0.7)) * ROT_SPEED;
    float totalRotation = (-0.4 * cos(t * 0.3) + 0.0714 * sin(t * 0.7)) * ROT_SPEED;

    float startBurst = smoothstep(BURST_TIME, 0.0, u_frame);
    float baseZoom = 0.985 + (0.012 * sin(t * 0.25)) * ZOOM_STRENGTH;
    float zoom = mix(baseZoom, 0.97, startBurst);
    
    vec2 feedbackUv = (uv - 0.5) * zoom * rot(rotation) + 0.5;
    vec3 backCol = texture2D(u_backbuffer, feedbackUv).rgb;

    // --- Dynamika Częstotliwości ---
    float speed = length(vec2(rotation * 5.0, (1.0 - zoom) * 10.0));
    float freq = mix(10.0, 1.0, clamp(speed * 2.5, 0.0, 1.0));
    bool activeFrame = mod(u_frame, floor(freq)) < 1.0;

    // --- Współrzędne i Kąty ---
    vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / u_resolution.y;
    vec2 p_seed = p * rot(totalRotation);
    float dist = length(p);
    float angleNorm = (atan(p_seed.y, p_seed.x) / 3.14159 + 1.0) * 0.5;

    float implosionFactor = smoothstep(0.999, 1.001, zoom);
    
    // --- NOWA LOGIKA SEGMENTÓW ---
    // Zmieniamy liczbę segmentów rzadziej (co 120 klatek / 2 sekundy)
    float segmentsSeed = floor(u_frame / 120.0);
    float numSegments = floor(1.0 + hash(segmentsSeed) * 20.0 - 5.0) ; 
    float segmentIdx = floor(angleNorm * numSegments);

    vec3 seedCol = vec3(0.0);
    float seedMask = 0.0;

    if (activeFrame) {
        // Wybór koloru
        vec3 col;
        if (numSegments == 1.0) {
            // Jeśli jest tylko jeden segment, zmieniamy kolor co 30 klatek
            col = mod(u_frame / 30.0, 2.0) < 1.0 ? RED : GOLD;
        } else {
            // W przeciwnym razie kolory naprzemienne po segmentach
            col = mod(segmentIdx, 2.0) < 1.0 ? RED : GOLD;
        }

        if (implosionFactor < 0.5) {
            // TRYB EKSPANSJI
            if (dist < 0.08) {
                seedMask = 1.0;
                seedCol = col;
            }
        } else {
            // TRYB IMPLOZJI
            if (dist > 0.46 && dist < 0.49) {
                seedMask = 1.0;
                seedCol = col;
            }
        }
    }

    vec3 final = backCol;
    if (seedMask > 0.5) {
        final = mix(final, seedCol, 0.9); 
    }

    gl_FragColor = vec4(final, 1.0);
}