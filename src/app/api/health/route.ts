export async function GET() {
  return Response.json({
    geminiKeySet: Boolean(process.env.GEMINI_API_KEY),
  });
}
