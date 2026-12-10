import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import type { Config } from "jest";
import nextJest from "next/jest.js";

// next/jest: SWC 변환, CSS·이미지·next/font 모킹, .env 로딩을 자동으로 설정한다.
const createJestConfig = nextJest({ dir: "./" });

// PRD 8장: lib/·api/ 커버리지 90% 이상 (CI에서 검사).
const COVERAGE_RULE = { lines: 90, branches: 100, functions: 90, statements: 90 };
const COVERED_LAYERS = ["lib", "api", "hooks"];

// F2 회고 개정안 1 (#23): lib/·api/·hooks/는 분기 커버리지 100%다. 방어 분기가 한 번도 실행되지
// 않으면 TEST-10(지우면 실패하는 테스트)을 지킬 수 없다. 아래 파일은 기준을 올릴 때 100%가 아니었다.
// 테스트를 보강하면 목록에서 뺀다 (#24). 새 파일을 목록에 넣지 않는다.
// 값은 그 파일의 분기 하한(%)이다. 기준을 올릴 때의 값보다 내려가지 않게 한다.
const BRANCH_EXCEPTIONS = new Map<string, number>([
  ["src/features/return-chart/api/explanation/handle-explanation-post.ts", 97],
  ["src/features/return-chart/hooks/use-element-width.ts", 80],
  ["src/features/return-chart/hooks/use-explanation.ts", 97],
  ["src/features/return-chart/lib/breakdown-chart.ts", 92],
  ["src/features/return-chart/lib/explanation-view.ts", 94],
  ["src/features/return-chart/lib/sse-parser.ts", 96],
]);

// 커버리지 집계 대상과 같은 기준으로 파일을 고른다 (collectCoverageFrom).
function isCoveredSource(file: string): boolean {
  return (
    /\.tsx?$/.test(file) &&
    !file.endsWith(".d.ts") &&
    path.basename(file) !== "types.ts" &&
    !file.split(path.sep).includes("__tests__")
  );
}

// 파일마다 기준을 건다. glob 키는 파일이 없으면 Jest가 "Coverage data ... was not found"로
// 실패하고, 한 파일에 glob과 경로 키가 겹치면 두 기준을 모두 검사해 예외를 둘 수 없다.
function buildLayerThresholds(): Record<string, typeof COVERAGE_RULE> {
  // jest는 레포 루트(package.json 위치)에서 실행된다. ESM 설정 파일이라 __dirname이 없다.
  const root = process.cwd();
  const featuresDir = path.join(root, "src/features");
  if (!existsSync(featuresDir)) return {};

  const thresholds: Record<string, typeof COVERAGE_RULE> = {};
  for (const feature of readdirSync(featuresDir)) {
    for (const layer of COVERED_LAYERS) {
      const layerDir = path.join(featuresDir, feature, layer);
      if (!existsSync(layerDir)) continue;
      for (const entry of readdirSync(layerDir, { recursive: true, encoding: "utf8" })) {
        if (!isCoveredSource(entry)) continue;
        const file = path.relative(root, path.join(layerDir, entry)).split(path.sep).join("/");
        const branchFloor = BRANCH_EXCEPTIONS.get(file);
        thresholds[`./${file}`] =
          branchFloor === undefined ? COVERAGE_RULE : { ...COVERAGE_RULE, branches: branchFloor };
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
  // 파일마다 따로 검사한다 (buildLayerThresholds). PRD 8장의 90%보다 분기 기준이 엄격하다.
  coverageThreshold: {
    // 전체 합계에는 기준을 두지 않는다. Jest 타입이 global 키를 요구해 빈 값으로 둔다.
    global: {},
    ...buildLayerThresholds(),
  },
};

export default createJestConfig(config);
