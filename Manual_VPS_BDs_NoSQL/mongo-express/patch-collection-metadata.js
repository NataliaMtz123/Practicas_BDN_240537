const fs = require('node:fs');

const target = process.argv[2];
if (!target) throw new Error('Debe indicar la ruta collection.js');

const source = fs.readFileSync(target, 'utf8');
const original = [
  '      const [stats, indexes] = await Promise.all([',
  '        req.collection.stats(),',
  '        req.collection.indexes(),',
  '      ]);',
].join('\n');
const replacement = [
  '      let stats = { indexSizes: {} };',
  '      let indexes = [];',
  '      try {',
  '        [stats, indexes] = await Promise.all([',
  '          req.collection.stats(),',
  '          req.collection.indexes(),',
  '        ]);',
  '      } catch (error) {',
  '        console.warn(',
  '          "Collection metadata unavailable; rendering documents without statistics or indexes:",',
  '          error.message,',
  '        );',
  '      }',
].join('\n');

const occurrences = source.split(original).length - 1;
if (occurrences !== 1) {
  throw new Error(`Se esperaba un único bloque de estadísticas; encontrados: ${occurrences}`);
}

fs.writeFileSync(target, source.replace(original, replacement));
console.log('Parche de metadata opcional aplicado a Mongo Express 1.0.2');
