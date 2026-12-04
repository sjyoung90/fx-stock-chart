import "@testing-library/jest-dom";
import { toHaveNoViolations } from "jest-axe";

// G12: 컴포넌트 테스트에서 expect(await axe(container)).toHaveNoViolations()로 접근성 자동 검사를 한다.
expect.extend(toHaveNoViolations);
