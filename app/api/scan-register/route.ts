import { NextResponse } from 'next/server';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const preferred = ['gemini-3.8-flash'];
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
    );
    if (!res.ok) return preferred;

    const data = await res.json();
    const excluded = ['embedding', 'imagen', 'veo', 'tts', 'image', 'robotics', 'computer-use', 'deep-research'];
    const discovered = (data.models || [])
      .filter(
        (m: { name?: string; supportedGenerationMethods?: string[] }) =>
          m.name?.includes('gemini') &&
          !excluded.some((word) => m.name?.toLowerCase().includes(word)) &&
          m.supportedGenerationMethods?.includes('generateContent')
      )
      .map((m: { name: string }) => m.name.replace('models/', ''));

    const flashModels = discovered.filter((id: string) => id.includes('flash'));
    const proModels = discovered.filter((id: string) => id.includes('pro'));
    return Array.from(new Set([...preferred, ...flashModels, ...proModels])).slice(0, 6);
  } catch {
    return preferred;
  }
}

export async function POST(req: Request) {
  try {
    const { imageBase64, mimeType } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API key not configured. Add GEMINI_API_KEY in Vercel Environment Variables.' },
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

    const modelsToTry = await getAvailableGeminiModels(apiKey);
    let lastError = 'All Gemini models are temporarily busy.';

    for (const model of modelsToTry) {
      for (let attempt = 0; attempt < 2; attempt++) {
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
        if ((response.status === 503 || response.status === 429) && attempt === 0) {
          await sleep(2500);
          continue;
        }
        break;
      }
    }

    return NextResponse.json(
      { error: `Google AI free server is busy right now. Wait 10 seconds and click upload again. (${lastError})` },
      { status: 503 }
    );
  } catch (err: unknown) {
    console.error('Scan error:', err);
    const message = err instanceof Error ? err.message : 'Failed to scan register image';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}