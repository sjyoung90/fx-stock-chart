import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

async function findMatches(directory, markers) {
  const entries = await readdir(directory, { withFileTypes: true });
  let found = false;
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (await findMatches(path, markers)) found = true;
    } else {
      const content = await readFile(path);
      if (markers.some((marker) => content.includes(marker))) {
        console.error(`금지 문자열 발견: ${path}`);
        found = true;
      }
    }
  }
  return found;
}

const sentinel = process.env.BUNDLE_CHECK_SENTINEL;
if (!sentinel) {
  console.error("BUNDLE_CHECK_SENTINEL이 필요합니다.");
  process.exitCode = 1;
} else {
  const markers = [sentinel, "OPENAI_API_KEY", "api.openai.com"].map((value) => Buffer.from(value));
  try {
    const staticMatch = await findMatches(".next/static", markers);
    const publicMatch = await findMatches("public", markers).catch((error) => {
      // public은 정적 파일을 추가하기 전까지 존재하지 않을 수 있다.
      if (error.code === "ENOENT" && error.path === "public") return false;
      throw error;
    });
    if (staticMatch || publicMatch) process.exitCode = 1;
    else console.log("클라이언트 번들 키 검사 통과");
  } catch (error) {
    if (error.code === "ENOENT" && error.path === ".next/static") {
      console.error("먼저 pnpm build를 실행하세요.");
    } else {
      console.error(
        `클라이언트 번들 검사 실패: ${error.path ?? "."} (${error.code ?? error.name})`,
      );
    }
    process.exitCode = 1;
  }
}
