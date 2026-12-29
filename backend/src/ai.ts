import "dotenv/config";

export async function checkAIService() {
  const baseUrl = process.env.AI_SERVICE_URL;

  if (!baseUrl) {
    throw new Error("AI_SERVICE_URL is missing.");
  }

  const response = await fetch(new URL("/health", baseUrl), {
    signal: AbortSignal.timeout(3000)
  });

  if (!response.ok) {
    throw new Error("AI service unavailable.");
  }

  const data = await response.json();

  if (data?.status !== "ok") {
    throw new Error("Unexpected health response.");
  }

  return data;
}
