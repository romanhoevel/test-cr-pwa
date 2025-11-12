// Short empathetic "Zwischenton" from CustomGPT (fallback if no key)
const ASSISTANT_ID_DEFAULT = 'g-WhMNZ5Yb8-test-c-r';

function fallbackUtterance(lang, step, data, lastAnswer){
  const L = (sde,sen)=> (lang==='en'?sen:sde);
  switch(step){
    case 2: return L("Danke – ich habe Ihr heutiges Befinden notiert.","Thank you — I’ve noted your overall feeling today.");
    case 3: {
      const v = Number(lastAnswer||0);
      if (v>=7) return L("Danke fürs Offen-Sein – das klingt deutlich. Ich gebe gleich achtsam weiter.","Thanks for sharing — that sounds significant. I’ll pass this on carefully.");
      if (v>=4) return L("Verstanden – wir behalten das im Blick.","Got it — we’ll keep an eye on that.");
      return L("Gut, das klingt beruhigend.","Good — that sounds reassuring.");
    }
    case 6: return L("Danke – Erschöpfung darf Raum haben. Wir gehen Schritt für Schritt weiter.","Thank you — it’s okay to feel tired. We’ll proceed gently.");
    case 7: return L("Danke für Ihre Offenheit – auch die Stimmung ist wichtig.","Thanks for your openness — mood matters as well.");
    default: return L("Danke, ich habe das vermerkt.","Thank you, I’ve noted that.");
  }
}

export default async function handler(req,res){
  if (req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  const { lang='de', step=0, data={}, lastAnswer='' } = req.body||{};
  try{
    if (!process.env.OPENAI_API_KEY) {
      return res.status(200).json({ utterance: fallbackUtterance(lang, step, data, lastAnswer) });
    }
    const headers = {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
      'OpenAI-Beta': 'assistants=v2'
    };
    const t = await fetch('https://api.openai.com/v1/threads', { method:'POST', headers });
    const thread = await t.json();
    if (!thread.id) throw new Error('Thread creation failed');

    const persona = lang==='en'
      ? "You are Test C+R, an empathic oncology check-in companion. Produce ONE short, friendly, human-like acknowledgement (max 18 words) to the last answer. Encourage without alarming. No medical advice. Output JSON: { \"utterance\": \"...\\" }."
      : "Du bist Test C+R, ein empathischer Begleiter für onkologische Verlaufserfassung. Formuliere EINE kurze, freundliche, menschliche Bestätigung (max. 18 Wörter) zur letzten Antwort. Ermutigend, ohne zu verängstigen. Keine medizinischen Ratschläge. Antworte als JSON: { \"utterance\": \"...\" }.";

    await fetch(`https://api.openai.com/v1/threads/${thread.id}/messages`, {
      method:'POST', headers,
      body: JSON.stringify({ role:'user', content:[
        { type:'text', text: persona },
        { type:'input_json', input_json: { step, data, lastAnswer, lang } }
      ] })
    });

    const runRes = await fetch(`https://api.openai.com/v1/threads/${thread.id}/runs`, {
      method:'POST', headers, body: JSON.stringify({ assistant_id: process.env.ASSISTANT_ID || ASSISTANT_ID_DEFAULT })
    });
    const run = await runRes.json();

    const start = Date.now(); let utter = null;
    while (Date.now()-start < 10000) {
      await new Promise(r=>setTimeout(r,1000));
      const st = await fetch(`https://api.openai.com/v1/threads/${thread.id}/runs/${run.id}`, { headers });
      const state = await st.json();
      if (state.status==='completed') {
        const msgsRes = await fetch(`https://api.openai.com/v1/threads/${thread.id}/messages?limit=1`, { headers });
        const msgs = await msgsRes.json();
        const content = msgs.data?.[0]?.content?.[0];
        if (content?.type==='output_json') utter = content.output_json?.utterance;
        else if (content?.type==='text') { try { utter = JSON.parse(content.text.value).utterance } catch {} }
        break;
      }
      if (['failed','cancelled','expired'].includes(state.status)) break;
    }
    return res.status(200).json({ utterance: utter || fallbackUtterance(lang, step, data, lastAnswer) });
  } catch (e) {
    return res.status(200).json({ utterance: fallbackUtterance(lang, step, data, lastAnswer) });
  }
}
