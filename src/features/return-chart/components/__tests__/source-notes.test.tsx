import { render, screen } from "@testing-library/react";
import { axe } from "jest-axe";

import { SourceNotes } from "../source-notes";

describe("SourceNotes", () => {
  it("출처·기준일·계산·시각 차이 주석을 이름표 목록으로 보인다 (C5, C8)", () => {
    render(<SourceNotes />);

    const terms = screen.getAllByRole("term").map((term) => term.textContent);
    expect(terms).toEqual(["주가", "환율", "계산", "시각 차이"]);
    expect(screen.getByText("가상 종목(가상 회사명·티커)의 합성 데이터")).toBeInTheDocument();
    expect(screen.getByText("ECB 기준환율, Frankfurter 경유")).toBeInTheDocument();
    expect(screen.getByText("2026-07-28")).toBeInTheDocument();
    expect(
      screen.getByText("지수·변동률·분해·그래프 해석은 이 서비스가 계산함"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /약 6시간 차이가 있습니다\. 주가 날짜마다 그날이나 그 이전의 가장 최근 환율/,
      ),
    ).toBeInTheDocument();
  });

  it("접근성 위반이 없다", async () => {
    const { container } = render(<SourceNotes />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
