import { handleExplanationPost } from "@/features/return-chart/api/explanation/handle-explanation-post";

export async function POST(request: Request): Promise<Response> {
  return handleExplanationPost(request);
}
