import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const explanationServerOnly = {
  group: ["@/features/*/api/explanation/*"],
  message: "A5: 서버 전용 모듈",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // MOD-9 (G3): 외부 패키지 → @/ → 상대 경로. eslint-config-next에 들어 있는 import 플러그인을 쓴다.
  {
    rules: {
      "import/order": [
        "error",
        {
          groups: ["builtin", "external", "internal", ["parent", "sibling", "index"]],
          pathGroups: [{ pattern: "@/**", group: "internal" }],
          pathGroupsExcludedImportTypes: ["builtin"],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
    },
  },
  // TEST-6 (G2): 테스트에서 fireEvent·createEvent를 직접 쓰지 않는다. userEvent로 안 되는 이벤트만
  // src/test-utils/dom-events.ts 도우미로 보낸다. 도우미 파일은 *.test.* 가 아니라 이 규칙에 걸리지 않는다.
  {
    files: ["src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@testing-library/react",
              importNames: ["fireEvent", "createEvent"],
              message:
                "TEST-6: userEvent를 쓴다. userEvent로 만들 수 없는 이벤트는 src/test-utils/dom-events.ts 도우미를 쓴다.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/**/components/**/*.tsx", "src/features/**/hooks/**/*.ts"],
    ignores: ["**/__tests__/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            explanationServerOnly,
            {
              group: ["@/features/*/api/get-rate-history"],
              message: "A5: 서버 전용 모듈",
            },
          ],
        },
      ],
    },
  },
  // F1 정적 셸의 서버 컴포넌트만 기존 환율 조회를 유지한다 (ADR-0004, A5).
  {
    files: ["src/features/return-chart/components/return-chart-section.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [explanationServerOnly] }],
      "no-restricted-syntax": [
        "error",
        {
          selector: "Program > ExpressionStatement[expression.value='use client']",
          message: "A5: 서버 컴포넌트에서 환율 조회를 시작한다.",
        },
      ],
    },
  },
  // Prettier와 충돌하는 포맷 규칙을 끈다. 반드시 마지막 규칙 묶음 뒤에 둔다.
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
  ]),
]);

export default eslintConfig;
