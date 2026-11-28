import { NextResponse } from 'next/server';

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

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are an AI digitizing handwritten hostel/PG register books.
Extract all students and their rooms from this image into a JSON array.
Respond ONLY with a valid JSON array, strictly adhering to this format:
[
  {"room": "101", "name": "Rahul Sharma", "phone": "9848012345", "rent": "6500", "paid": true},
  {"room": "101", "name": "Karthik Reddy", "phone": "9123456789", "rent": "6500", "paid": true},
  {"room": "102", "name": "Sneha Rao", "phone": "9988776655", "rent": "6500", "paid": false},
  {"room": "102", "name": "Divya K.", "phone": "9000112233", "rent": "6500", "paid": true},
  {"room": "103", "name": "Ananya Das", "phone": "9876543210", "rent": "7000", "paid": true},
  {"room": "103", "name": "Pooja M.", "phone": "9100223344", "rent": "7000", "paid": false}
]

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
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: `Gemini API error: ${errText}` }, { status: response.status });
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';

    // Robust parsing: extract array from within text even if enclosed in markdown backticks
    let cleaned = rawText.trim();
    const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      cleaned = jsonMatch[0];
    }

    const rows = JSON.parse(cleaned);
    return NextResponse.json({ rows });
  } catch (err: unknown) {
    console.error('Scan error:', err);
    const message = err instanceof Error ? err.message : 'Failed to scan register image';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}