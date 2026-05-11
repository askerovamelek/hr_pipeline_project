require('dotenv').config();
const OpenAI = require('openai');
const fs = require('fs-extra');
const path = require('path');
const mammoth = require('mammoth');

const client = new OpenAI({ 
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1"
});

async function extractText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const buf = await fs.readFile(filePath);
  
  if (ext === '.pdf') {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
    const pdf = await loadingTask.promise;
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(item => item.str).join(' ') + '\n';
    }
    return text;
  } else if (ext === '.docx' || ext === '.doc') {
    const result = await mammoth.extractRawText({ buffer: buf });
    return result.value;
  }
  return buf.toString('utf-8');
}

async function scoreCV(cvText, jdText) {
  const response = await client.chat.completions.create({
    model:'llama-3.3-70b-versatile',
    max_tokens: 500,
    messages: [{
      role: 'user',
      content: `Aşağıdakı iş elanına görə CV-ni 0-100 arası qiymətləndir.
Yalnız JSON cavab ver, başqa heç nə yazma:
{"score": 85, "strengths": "Python, ML", "weaknesses": "Az təcrübə", "summary": "Güclü namizəd"}

İş elanı:
${jdText}

CV:
${cvText}`
    }]
    
  });

  return JSON.parse(response.choices[0].message.content);
}

async function runScoring() {
  const cvDir = 'cvs';
  const jdDir = 'job_descriptions';

  const jdFiles = await fs.readdir(jdDir);
  if (jdFiles.length === 0) { console.log('JD tapılmadı!'); return; }
  const jdText = await extractText(path.join(jdDir, jdFiles[0]));

  const cvFiles = (await fs.readdir(cvDir)).filter(f =>
    ['.pdf','.docx','.doc','.txt'].includes(path.extname(f).toLowerCase())
  );

  console.log(`${cvFiles.length} CV tapıldı, qiymətləndirmə başlayır...\n`);

  const results = [];
  for (const fileName of cvFiles) {
    try {
      process.stdout.write(`Oxunur: ${fileName} ... `);
      const cvText = await extractText(path.join(cvDir, fileName));
      const result = await scoreCV(cvText, jdText);
      results.push({ fileName, ...result });
      console.log(`Xal: ${result.score}`);
    } catch (e) {
      console.log(`XETA: ${e.message}`);
    }
  }

  results.sort((a, b) => b.score - a.score);
  const top5 = results.slice(0, 5);

  await fs.ensureDir('top5_candidates');
  await fs.writeJson('top5_candidates/scores.json', results, { spaces: 2 });

  for (const cv of top5) {
    await fs.copy(path.join(cvDir, cv.fileName), path.join('top5_candidates', cv.fileName));
  }

  console.log('\n=== TOP 5 ===');
  top5.forEach((cv, i) => {
    console.log(`${i+1}. ${cv.fileName} — ${cv.score}/100`);
    console.log(`   Güclü: ${cv.strengths}`);
  });

  console.log('\nTop 5 fayllar top5_candidates/ qovluğuna köçürüldü.');
}

runScoring().catch(console.error);