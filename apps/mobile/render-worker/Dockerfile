FROM oven/bun:1.3.14-alpine

RUN apk add --no-cache ca-certificates ffmpeg

WORKDIR /app

COPY render-worker/package.json render-worker/bun.lock ./
RUN bun install --frozen-lockfile --production --omit peer \
  && rm -rf \
    node_modules/@shopify/react-native-skia/android \
    node_modules/@shopify/react-native-skia/apple \
    node_modules/@shopify/react-native-skia/cpp \
    node_modules/@shopify/react-native-skia/libs \
    node_modules/@shopify/react-native-skia/scripts \
    node_modules/@shopify/react-native-skia/src \
    node_modules/@shopify/react-native-skia/lib/module \
    node_modules/@shopify/react-native-skia/lib/typescript \
    /root/.bun/install/cache

COPY assets/fonts/prototype ./assets/fonts/prototype
COPY components/prototypes/skia-membership-badge-shaders.ts ./components/prototypes/skia-membership-badge-shaders.ts
COPY scripts/render-membership-badge-prototype.tsx ./scripts/render-membership-badge-prototype.tsx
COPY render-worker/server.ts ./render-worker/server.ts

ENV MAX_CONCURRENT_RENDERS=1
ENV PORT=3000
ENV RENDER_TIMEOUT_MS=180000

EXPOSE 3000

CMD ["bun", "render-worker/server.ts"]
