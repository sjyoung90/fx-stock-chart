import { buildBreakdownDisplay } from "../breakdown-display";
import { buildExplanationInput } from "../explanation-input";

const SYMBOL = { code: "BRMF", name: "Brightmoor Foods" } as const;
const WINDOW = { start: "2026-06-26", end: "2026-07-28" };
const DISPLAY = buildBreakdownDisplay({
  symbol: SYMBOL,
  period: "1m",
  changes: {
    priceReturn: -0.012979,
    fxReturn: -0.050128,
    krwReturn: -0.062456,
  },
});

describe("buildExplanationInput", () => {
  it("분해할 값이 있으면 각 표시 문자열과 실제 거래일을 복사한다", () => {
    const input = buildExplanationInput(DISPLAY, WINDOW);

    expect(input).toEqual({
      symbolName: SYMBOL.name,
      symbolCode: SYMBOL.code,
      periodLabel: "1개월",
      window: WINDOW,
      priceReturn: "−1.30%",
      fxReturn: "−5.01%",
      krwReturn: "−6.25%",
      pricePart: "−1.30%p",
      fxPart: "−5.01%p",
      crossTerm: "+0.07%p",
      fxImpact: "−4.95%p",
      summary: DISPLAY.summary.text,
    });
  });

  it("분해가 누락됐거나 행의 표시 값이 없으면 null을 반환한다", () => {
    const missing = buildBreakdownDisplay({ symbol: SYMBOL, period: "1m", changes: null });
    const missingValues = DISPLAY.rows.map((row) => ({
      ...row,
      value: { ...row.value, isMissing: true },
    }));
    const missingDetail = DISPLAY.rows.map((row) =>
      row.key === "price" ? { ...row, detailValue: null } : row,
    );

    expect(buildExplanationInput(missing, WINDOW)).toBeNull();
    expect(buildExplanationInput({ ...DISPLAY, rows: missingValues }, WINDOW)).toBeNull();
    expect(buildExplanationInput({ ...DISPLAY, rows: missingDetail }, WINDOW)).toBeNull();
    expect(buildExplanationInput({ ...DISPLAY, rows: [] }, WINDOW)).toBeNull();
  });
});
