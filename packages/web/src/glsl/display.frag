precision highp float;
uniform float u_frame;
uniform vec2 u_resolution;
uniform sampler2D u_texture;

// --- PARAMETRY DO REGULACJI ---
const vec3 BG_COLOR    = vec3(1, 1.0, 1);

// const vec3  BG_COLOR   = vec3(0.875, 0.878, 0.886); // Kolor tła
const float L_RADIUS   = 0.75;
const float L_ROUNDING = 0.01;
const float L_HEIGHT   = 0.1;
const float S_RADIUS   = 0.06;
const float S_LEN      = 1.2;

float sdRoundedCylinder( vec3 p, float ra, float rb, float h )
{
  vec2 d = vec2( length(p.xz)-ra+rb, abs(p.y) - h + rb );
  return min(max(d.x,d.y),0.0) + length(max(d,0.0)) - rb;
}

float sdStick(vec3 p) {
    vec3 q = p;
    q.x += (L_RADIUS + S_LEN - 0.05);
    vec2 d = abs(vec2(length(q.yz), q.x)) - vec2(S_RADIUS, S_LEN);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

vec3 rotate90(vec3 p) {
    return vec3(p.z, p.y+ 0., -p.x);
}

float map(vec3 p) {
    vec3 pr = rotate90(p);
    float head = sdRoundedCylinder(pr, L_RADIUS, L_ROUNDING, L_HEIGHT);
    float stick = sdStick(pr);
    return min(head, stick);
}

vec4 render(vec2 uv) {
    // Kamera pod lekkim kątem
    vec3 ro = vec3(1.25, 2.5, 0.25);
    vec3 target = vec3(0.0, 0.0, -0.2);
    
    vec3 fwd = normalize(target - ro);
    vec3 right = normalize(cross(fwd, vec3(0.0, 0.0, 1.0)));
    vec3 up = cross(right, fwd);
    
    vec3 rd = normalize(fwd * .8 + right * uv.x + up * uv.y);

    float t = 0.0, d = 0.0;
    for(int i = 0; i < 128; i++) {
        vec3 p = ro + rd * t;
        d = map(p);
        if(d < 0.0001 || t > 8.0) break;
        t += d;
    }

    if(t < 8.0) {
        vec3 p = ro + rd * t;
        vec3 pr = rotate90(p);
        
        vec2 e = vec2(0.0001, 0.0);
        vec3 n = normalize(vec3(
            map(p+e.xyy) - map(p-e.xyy),
            map(p+e.yxy) - map(p-e.yxy),
            map(p+e.yyx) - map(p-e.yyx)
        ));

        float dHead = sdRoundedCylinder(pr, L_RADIUS, L_ROUNDING, L_HEIGHT);
        float dStick = sdStick(pr);

        vec3 baseCol;
        if (dHead < dStick + 0.001) {
            vec2 patternUv = pr.xz * 0.63 + 0.5;
            baseCol = texture2D(u_texture, patternUv).rgb;
        } else {
            baseCol = vec3(0.96, 0.96, 0.98);
        }

        vec3 l1 = normalize(vec3(1.0, 2.0, 1.0));
        float diff1 = max(dot(n, l1), 0.0);
        float spec1 = pow(max(dot(reflect(-l1, n), -rd), 0.0), 128.0);

        vec3 l2 = normalize(vec3(-1.0, 1.5, -0.5));
        float diff2 = max(dot(n, l2), 0.0) * 0.4;

        float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
        
        vec3 res = baseCol * (diff1 * 0.7 + diff2 + 0.35);
        res += (spec1 * 0.8) + (fresnel * 0.4 * vec3(1.0, 0.9, 0.9));
        
        return vec4(pow(res, vec3(0.95)), 1.0);
    }

    return vec4(BG_COLOR, 1.0);
}

void main() {
    #define AA 2
    vec4 totalColor = vec4(0.0);
    for(int m = 0; m < AA; m++) {
        for(int n = 0; n < AA; n++) {
            vec2 offset = (vec2(float(m), float(n)) / float(AA)) - 0.5;
            vec2 uv = (gl_FragCoord.xy + offset - 0.5 * u_resolution.xy) / min(u_resolution.y, u_resolution.x);
            totalColor += render(uv);
        }
    }
    gl_FragColor = totalColor / float(AA * AA);
}