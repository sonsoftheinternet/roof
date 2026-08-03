export const METAL_BADGE_SHADER_SOURCE = `
uniform float2 u_origin;
uniform float2 u_size;
uniform float u_progress;
uniform float u_variant;
uniform float2 u_touch;

float hash(float2 p) {
  p = fract(p * float2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

half4 main(float2 p) {
  float2 uv = (p - u_origin) / u_size;
  float phase = u_progress * 6.28318530718;
  float variantA = 1.0 - step(0.5, u_variant);
  float variantC = step(1.5, u_variant);
  float variantB = 1.0 - variantA - variantC;

  float brushFine = sin(uv.y * 1150.0 + sin(uv.x * 19.0) * 2.0);
  float brushWide = sin(uv.y * 126.0 + uv.x * 8.0);
  float grain = hash(floor(p * float2(0.72, 0.88))) - 0.5;

  float lightCenter = 0.5 + 0.34 * sin(phase + u_touch.x * 0.9);
  float diagonal = uv.x + uv.y * (0.16 + u_touch.y * 0.05);
  float satinKey = exp(-pow((diagonal - lightCenter) / 0.22, 2.0));
  float satinRim = exp(-pow((uv.x - (0.78 - lightCenter * 0.12)) / 0.055, 2.0));

  float chromeCenter = 0.5 + 0.43 * sin(phase - 0.7 + u_touch.x);
  float chromeBand = exp(-pow((diagonal - chromeCenter) / 0.06, 2.0));
  float chromeBandWide = exp(-pow((uv.x - (1.0 - chromeCenter)) / 0.16, 2.0));
  float chromeHorizon = smoothstep(0.47, 0.5, uv.y) -
    smoothstep(0.57, 0.61, uv.y);

  float machineCenter = 0.5 + 0.27 * sin(phase + 1.2 + u_touch.x * 0.7);
  float machineKey = exp(-pow((uv.x - machineCenter) / 0.27, 2.0));
  float machineGrain = hash(floor(p * 1.45)) - 0.5;

  float3 satin = float3(0.46, 0.49, 0.51);
  satin += satinKey * float3(0.37, 0.39, 0.40);
  satin += satinRim * float3(0.16, 0.18, 0.20);
  satin += (brushFine * 0.018 + brushWide * 0.012 + grain * 0.018);

  float3 chrome = float3(0.025, 0.03, 0.038);
  chrome += chromeBand * float3(0.85, 0.90, 0.96);
  chrome += chromeBandWide * float3(0.10, 0.13, 0.17);
  chrome += chromeHorizon * float3(0.08, 0.095, 0.12);
  chrome += brushFine * 0.004;

  float3 machined = float3(0.40, 0.42, 0.43);
  machined += machineKey * float3(0.20, 0.22, 0.23);
  machined += machineGrain * 0.035 + brushWide * 0.008;

  float3 color = satin * variantA + chrome * variantB + machined * variantC;
  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  color *= 0.76 + 0.24 * smoothstep(0.0, 0.055, edge);
  color += (1.0 - smoothstep(0.0, 0.012, edge)) * 0.16;

  return half4(color, 1.0);
}
`;

export const METAL_BADGE_BACKGROUND_SHADER_SOURCE = `
uniform float2 u_resolution;
uniform float u_progress;
uniform float u_variant;
uniform float2 u_touch;

half4 main(float2 p) {
  float2 uv = p / u_resolution;
  float phase = u_progress * 6.28318530718;
  float aspect = u_resolution.x / u_resolution.y;
  float2 q = float2((uv.x - 0.5) * aspect, uv.y - 0.5);

  float movingX = 0.22 * sin(phase - 0.4) + u_touch.x * 0.04;
  float movingY = 0.12 * cos(phase) + u_touch.y * 0.03;
  float key = exp(-dot(q - float2(movingX, movingY), q - float2(movingX, movingY)) * 7.5);
  float rim = exp(-dot(q - float2(-0.48, -0.31), q - float2(-0.48, -0.31)) * 4.0);
  float floorGlow = exp(-pow((uv.y - 0.72) / 0.15, 2.0)) *
    exp(-pow((uv.x - 0.5) / 0.55, 2.0));

  float variantA = 1.0 - step(0.5, u_variant);
  float variantC = step(1.5, u_variant);
  float variantB = 1.0 - variantA - variantC;
  float3 tint =
    float3(0.055, 0.064, 0.072) * variantA +
    float3(0.032, 0.039, 0.055) * variantB +
    float3(0.063, 0.061, 0.057) * variantC;

  float vignette = 1.0 - smoothstep(0.28, 0.84, length(q));
  float3 color = float3(0.012, 0.014, 0.017);
  color += tint * key;
  color += float3(0.025, 0.030, 0.038) * rim;
  color += float3(0.026, 0.030, 0.035) * floorGlow;
  color *= 0.68 + vignette * 0.32;
  return half4(color, 1.0);
}
`;
