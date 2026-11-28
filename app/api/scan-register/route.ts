import { NextResponse } from 'next/server';

const MODELS = ['gemini-3.8-flash', 'gemini-3.8-flash-lite'];

export async function POST(req: Request) {
  try {
    const { imageBase64, mimeType } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API key not configured. Please add GEMINI_API_KEY to your Vercel Environment Variables.' },
        { status: 400 }
      );
    }

    const requestBody = JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `You are an AI digitizing handwritten hostel/PG register books.
Extract all students and their rooms from this image into a JSON array.
Respond ONLY with a valid JSON array, strictly adhering to this format:
[
  {"room": "101", "name": "Rahul Sharma", "phone": "9848012345", "rent": "6500", "paid": true}
]

Rules:
- "room": room number as string (apply room headings to all students listed under that room).
- "name": student full name.
- "phone": 10-digit mobile number if written, otherwise "".
- "rent": numeric monthly rent string (default "6500" if not written).
- "paid": true if marked paid/tick/cash/received, false if pending/due/unpaid.
Do not include any conversational text, markdown formatting, or code blocks. Output ONLY the JSON array.`,
            },
            {
              inline_data: {
                mime_type: mimeType || 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        },
      ],
    });

    let lastError = 'All Gemini models are temporarily busy. Please wait 5 seconds and try again.';

    for (const model of MODELS) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
        }
      );

      if (response.ok) {
        const data = await response.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';

        let cleaned = rawText.trim();
        const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          cleaned = jsonMatch[0];
        }

        const rows = JSON.parse(cleaned);
        return NextResponse.json({ rows });
      }

      lastError = await response.text();
      // If 503 (high demand) or 429 (rate limit), try the next fallback model immediately
      if (response.status !== 503 && response.status !== 429) {
        break;
      }
    }

    return NextResponse.json(
      { error: `Temporary server busy. Please tap OK and upload again in 5 seconds. (${lastError})` },
      { status: 503 }
    );
  } catch (err: unknown) {
    console.error('Scan error:', err);
    const message = err instanceof Error ? err.message : 'Failed to scan register image';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}