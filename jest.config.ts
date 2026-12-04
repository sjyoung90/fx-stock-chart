import type { Config } from "jest";
import nextJest from "next/jest.js";

// next/jest: SWC 변환, CSS·이미지·next/font 모킹, .env 로딩을 자동으로 설정한다.
const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
  testPathIgnorePatterns: ["<rootDir>/node_modules/", "<rootDir>/.next/", "<rootDir>/e2e/"],
  // 테스트마다 jest.spyOn으로 바꾼 구현을 자동으로 되돌린다. 기대가 실패해도 다음 테스트에 새지 않는다.
  restoreMocks: true,
  coverageProvider: "v8",
  // types.ts는 타입만 두는 파일이라 런타임 코드가 없다 (MOD-8). 합계를 왜곡하지 않게 뺀다.
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/**/*.d.ts",
    "!src/**/types.ts",
    "!src/app/**/layout.tsx",
  ],
  // PRD 8장: lib/·api/ 커버리지 90% 이상. glob 키라 파일마다 따로 검사한다.
  coverageThreshold: {
    // 전체 합계에는 기준을 두지 않는다. Jest 타입이 global 키를 요구해 빈 값으로 둔다.
    global: {},
    "./src/features/*/lib/**": { lines: 90, branches: 90, functions: 90, statements: 90 },
    "./src/features/*/api/**": { lines: 90, branches: 90, functions: 90, statements: 90 },
  },
};

export default createJestConfig(config);
