// DOJO — renderizador mínimo de markdown para os blocos de lição.
// Aceita: **negrito**, *itálico*, `código`, tabelas e quebras de linha.
// Escapa HTML antes de tudo, para que nenhum conteúdo consiga injetar tag.

const MD = (function () {
  function escapar(t) {
    return t
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function inline(t) {
    return escapar(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }

  // linha de tabela markdown -> array de células
  function celulas(linha) {
    return linha.replace(/^\||\|$/g, '').split('|').map(function (c) {
      return c.trim();
    });
  }

  function ehSeparador(linha) {
    return /^\|?[\s:|-]+\|[\s:|-]*$/.test(linha) && linha.indexOf('-') !== -1;
  }

  // texto completo -> HTML (parágrafos, tabelas e blocos de código cercados)
  function render(texto) {
    const linhas = texto.split('\n');
    const saida = [];
    let i = 0;

    while (i < linhas.length) {
      const linha = linhas[i];

      // bloco de código cercado por ```
      if (linha.trim().indexOf('```') === 0) {
        const corpo = [];
        i++;
        while (i < linhas.length && linhas[i].trim().indexOf('```') !== 0) {
          corpo.push(linhas[i]);
          i++;
        }
        i++; // pula o fechamento
        saida.push('<pre class="cod"><code>' + escapar(corpo.join('\n')) + '</code></pre>');
        continue;
      }

      // tabela: linha com | seguida de separador
      if (linha.indexOf('|') !== -1 && i + 1 < linhas.length && ehSeparador(linhas[i + 1])) {
        const cab = celulas(linha);
        i += 2;
        const corpo = [];
        while (i < linhas.length && linhas[i].indexOf('|') !== -1) {
          corpo.push(celulas(linhas[i]));
          i++;
        }
        let html = '<table class="tab"><thead><tr>';
        cab.forEach(function (c) { html += '<th>' + inline(c) + '</th>'; });
        html += '</tr></thead><tbody>';
        corpo.forEach(function (linhaCels) {
          html += '<tr>';
          linhaCels.forEach(function (c) { html += '<td>' + inline(c) + '</td>'; });
          html += '</tr>';
        });
        saida.push(html + '</tbody></table>');
        continue;
      }

      // parágrafo: acumula até linha em branco
      if (linha.trim() === '') { i++; continue; }
      const par = [];
      while (i < linhas.length && linhas[i].trim() !== '' &&
             linhas[i].trim().indexOf('```') !== 0) {
        par.push(linhas[i]);
        i++;
      }
      saida.push('<p>' + inline(par.join('\n')).replace(/\n/g, '<br>') + '</p>');
    }

    return saida.join('');
  }

  return { render: render, inline: inline, escapar: escapar };
})();

if (typeof module !== 'undefined') { module.exports = MD; }
