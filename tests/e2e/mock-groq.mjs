// Stands in for the AI service, so tests are free, fast and repeatable.
import http from 'node:http';

http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      let answer = { translation: 'नमस्ते', detectedLanguageName: 'English', detectedLanguageCode: 'en' };
      if (body.includes('datesMoney'))
        answer = { about: 'A rent notice.', actions: ['Pay the rent'], datesMoney: ['5 January: Rs 12000'], watchOut: [] };
      else if (body.includes('readback')) answer = { readback: 'Kya main kal chhutti le sakta hoon?' };
      else if (body.includes('what they need to tell')) answer = { message: 'May I take leave tomorrow?', caution: '' };

      // A short delay, like a real model, so loading states can be seen.
      setTimeout(() => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            id: 'mock',
            object: 'chat.completion',
            created: 0,
            model: 'mock',
            choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(answer) } }],
          }),
        );
      }, 500);
    });
  })
  .listen(8999, '127.0.0.1');