import { ReturnChartSection } from "@/features/return-chart/components/return-chart-section";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">FX Stock Chart</h1>
      <p className="text-muted mt-2">환율을 함께 보는 해외주식 원화 수익률 차트</p>
      <ReturnChartSection />
    </main>
  );
}
