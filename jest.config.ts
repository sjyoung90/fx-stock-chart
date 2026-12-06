import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import type { Config } from "jest";
import nextJest from "next/jest.js";

// next/jest: SWC 변환, CSS·이미지·next/font 모킹, .env 로딩을 자동으로 설정한다.
const createJestConfig = nextJest({ dir: "./" });

const COVERAGE_RULE = { lines: 90, branches: 90, functions: 90, statements: 90 };
const COVERED_LAYERS = ["lib", "api"];

// PRD 8장: lib/·api/ 커버리지 90% 이상. 파일이 하나도 없는 glob 키에 기준을 걸면 Jest가
// "Coverage data ... was not found"로 실패하므로, 실제로 있는 기능 폴더에만 기준을 건다.
function buildLayerThresholds(): Record<string, typeof COVERAGE_RULE> {
  // jest는 레포 루트(package.json 위치)에서 실행된다. ESM 설정 파일이라 __dirname이 없다.
  const featuresDir = path.join(process.cwd(), "src/features");
  if (!existsSync(featuresDir)) return {};

  const thresholds: Record<string, typeof COVERAGE_RULE> = {};
  for (const feature of readdirSync(featuresDir)) {
    for (const layer of COVERED_LAYERS) {
      if (existsSync(path.join(featuresDir, feature, layer))) {
        thresholds[`./src/features/${feature}/${layer}/**`] = COVERAGE_RULE;
      }
    }
  }
  return thresholds;
}

const config: Config = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  // __tests__/fixtures/는 테스트가 import하는 고정 데이터다. 기본 testMatch가 __tests__ 아래 파일을
  // 모두 테스트로 보므로 뺀다.
  testPathIgnorePatterns: [
    "<rootDir>/node_modules/",
    "<rootDir>/.next/",
    "<rootDir>/e2e/",
    "/__tests__/fixtures/",
  ],
  // 테스트마다 jest.spyOn으로 바꾼 구현을 자동으로 되돌린다. 기대가 실패해도 다음 테스트에 새지 않는다.
  restoreMocks: true,
  coverageProvider: "v8",
  // types.ts는 타입만 두는 파일이라 런타임 코드가 없다 (MOD-8). 합계를 왜곡하지 않게 뺀다.
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/**/*.d.ts",
    "!src/**/types.ts",
    "!src/**/__tests__/**",
    "!src/app/**/layout.tsx",
  ],
  // glob 키라 파일마다 따로 검사한다 (buildLayerThresholds).
  coverageThreshold: {
    // 전체 합계에는 기준을 두지 않는다. Jest 타입이 global 키를 요구해 빈 값으로 둔다.
    global: {},
    ...buildLayerThresholds(),
  },
};

export default createJestConfig(config);
