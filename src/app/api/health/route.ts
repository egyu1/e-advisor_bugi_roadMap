export async function GET() {
  return Response.json({
    geminiKeySet: Boolean(process.env.GEMINI_API_KEY),
  });
<<<<<<< HEAD
}
=======
}
>>>>>>> 63d4de5213c33d79a67c99204bbde026473f57ed
