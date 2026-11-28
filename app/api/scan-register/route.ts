import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { imageBase64, mimeType } = await req.json();
    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API key not configured yet. You can still type rows in the table below!' },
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
                  text: `You are digitizing a handwritten Indian hostel/PG register book page.
Extract every student/resident entry visible on the page and return ONLY a valid JSON array (no markdown, no backticks) with this exact structure:
[{"room":"101","name":"Rahul Sharma","phone":"9876543210","rent":"6500","paid":true}]

Rules:
- "room": room number as string (e.g. "101", "G-2"). If grouped under a room heading, apply that room to all students under it.
- "name": student full name.
- "phone": 10-digit mobile number if written, otherwise "".
- "rent": numeric monthly rent string (default "6500" if not written).
- "paid": true if marked paid/tick/P/received, false if pending/due/unpaid.`,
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

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const rows = JSON.parse(cleaned);

    return NextResponse.json({ rows });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to scan register image';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}