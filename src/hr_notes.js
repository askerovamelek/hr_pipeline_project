const fs = require('fs-extra');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(res => rl.question(q, res));

async function addNotes() {
  const scores = await fs.readJson('top5_candidates/scores.json');
  const top5 = scores.slice(0, 5);
  await fs.ensureDir('hr_notes');

  console.log('\n=== HR Baxış Sessiyası ===\n');

  for (const cv of top5) {
    console.log(`\nNamizəd: ${cv.fileName}`);
    console.log(`Xal: ${cv.score}/100`);
    console.log(`Güclü tərəflər: ${cv.strengths}`);
    console.log(`Zəif tərəflər: ${cv.weaknesses}`);
    console.log(`Xülasə: ${cv.summary}`);

    const note = await ask('HR notu (Enter ilə keç): ');
    const decision = await ask('Qərar (dəvət et / gözlə / rədd et): ');

    const notePath = path.join('hr_notes', cv.fileName.replace(/\.[^.]+$/, '_notes.txt'));
    const content = `Namizəd: ${cv.fileName}
Xal: ${cv.score}/100
Tarix: ${new Date().toLocaleString('az-AZ')}
---
AI Xülasəsi: ${cv.summary}
Güclü: ${cv.strengths}
Zəif: ${cv.weaknesses}
---
HR Notu: ${note || '—'}
Qərar: ${decision || '—'}
`;
    await fs.writeFile(notePath, content, 'utf-8');
    console.log(`Not saxlanıldı: ${notePath}`);
  }

  rl.close();
  console.log('\nBütün notlar hr_notes/ qovluğuna yazıldı.');
}

addNotes().catch(console.error);