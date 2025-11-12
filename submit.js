// API endpoint with fallback if no OpenAI key is provided.
import nodemailer from 'nodemailer';
const ASSISTANT_ID_DEFAULT = 'g-WhMNZ5Yb8-test-c-r';

function templateSummary(entry) {
  const flags = [];
  const pain = Number(entry.pain||-1);
  if (pain >= 7) flags.push("starke Schmerzen");
  const tempBucket = String(entry.temperature||"");
  if (tempBucket.includes("≥ 38,3")) flags.push("Fieber (≥ 38,3 °C)");
  const fatigue = (entry.fatigue||"").toLowerCase();
  if (fatigue.startsWith("stark") || fatigue==="severe") flags.push("starke Fatigue");
  const mood = (entry.mood||"").toLowerCase();
  if (mood.includes("stark")) flags.push("stark belastete Stimmung");
  const appetite = (entry.appetite||"").toLowerCase();
  if (appetite.startsWith("kein") || appetite==="no appetite") flags.push("kein Appetit");

  const subject = `Verlaufsübersicht ${entry.patientId} – ${entry.date}`;
  const body = `Verlaufsübersicht – ${entry.patientId} – ${entry.date}

Befinden: ${entry.wellbeing}/10
Schmerz: ${entry.pain}/10
Übelkeit: ${entry.nausea}
Appetit: ${entry.appetite}
Fatigue: ${entry.fatigue}
Stimmung: ${entry.mood}
Temperatur: ${entry.temperature}
Medikation: ${entry.meds}
Notizen: ${entry.notes||'-'}

Status: ${flags.length ? '⚠️ ' + flags.join(', ') : 'Keine akuten Auffälligkeiten'}
Empfehlung: Bei Auffälligkeiten Rückruf einplanen; ansonsten Routinekontrolle.`;
  return { subject, body };
}

export default async function handler(req,res){
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const entry = req.body;
  if (!entry?.patientId || !entry?.date) return res.status(400).json({ error: 'patientId and date required' });
  if (!entry?.consent) return res.status(400).json({ error: 'consent required' });

  try {
    let subject, body;

    if (process.env.OPENAI_API_KEY) {
      const ASSISTANT_ID = process.env.ASSISTANT_ID || ASSISTANT_ID_DEFAULT;
      const headers = {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
        'OpenAI-Beta': 'assistants=v2'
      };
      const t = await fetch('https://api.openai.com/v1/threads', { method: 'POST', headers });
      const thread = await t.json();
      if (!thread.id) throw new Error('Thread creation failed');

      const systemHint = `Du bist Test C+R. Analysiere die folgenden Patientendaten (JSON).
Spracheingaben können deutsch oder englisch sein, aber DEINE AUSGABE MUSS IMMER KOMPLETT AUF DEUTSCH SEIN.
Erzeuge eine prägnante Tageszusammenfassung für das Praxisteam, markiere Red Flags (z. B. Fieber ≥38,3 °C, Schmerz ≥7/10 oder Anstieg ≥3, starke Fatigue, Stimmung stark belastet, kein Appetit).
Antworte ausschließlich als JSON im Format:
{
  "subject": "Verlaufsübersicht ${entry.patientId} – ${entry.date}",
  "body": "E-Mail-Text in Deutsch mit strukturierter Übersicht, Flags, Empfehlungen"
}`;

      await fetch(`https://api.openai.com/v1/threads/${thread.id}/messages`, {
        method:'POST', headers,
        body: JSON.stringify({ role:'user', content:[
          { type:'text', text: systemHint },
          { type:'input_json', input_json: entry }
        ] })
      });

      const runRes = await fetch(`https://api.openai.com/v1/threads/${thread.id}/runs`, {
        method:'POST', headers, body: JSON.stringify({ assistant_id: ASSISTANT_ID })
      });
      const run = await runRes.json();

      const start = Date.now(); let final = null;
      while (Date.now()-start < 20000) {
        await new Promise(r=>setTimeout(r,1200));
        const st = await fetch(`https://api.openai.com/v1/threads/${thread.id}/runs/${run.id}`, { headers });
        const state = await st.json();
        if (state.status==='completed') {
          const msgsRes = await fetch(`https://api.openai.com/v1/threads/${thread.id}/messages?limit=1`, { headers });
          const msgs = await msgsRes.json();
          const content = msgs.data?.[0]?.content?.[0];
          if (content?.type==='output_json') final = content.output_json;
          else if (content?.type==='text') { try { final = JSON.parse(content.text.value) } catch {} }
          break;
        }
        if (['failed','cancelled','expired'].includes(state.status)) break;
      }
      const out = final || templateSummary(entry);
      subject = out.subject;
      body = out.body;
    } else {
      const out = templateSummary(entry);
      subject = out.subject;
      body = out.body;
    }

    if (body && process.env.EMAIL_TO && process.env.SMTP_HOST) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
      });
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to: process.env.EMAIL_TO,
        subject, text: body
      });
    }

    return res.status(200).json({ ok:true, subject, body, emailed: Boolean(body && process.env.EMAIL_TO) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
