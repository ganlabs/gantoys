/* Toy Contratações (tabela).

   Lê uma tabela copiada do e-mail (TSV, CSV com vírgula, CSV com ponto e
   vírgula, campos separados por barra vertical ou colunas alinhadas por dois
   espaços) e devolve as quatro colunas principais — número do processo, pasta
   cliente, réu e data da contratação — seguidas das demais colunas da entrada,
   com o cabeçalho original.

   A linha de cabeçalho pode estar em qualquer posição: a saudação do e-mail e
   o assunto são ignorados. Os apelidos das colunas variam entre os relatórios,
   por isso o mapeamento é feito por apelido normalizado, não por posição.

   Só entram as linhas do executor Fernando Henrique. Quando a tabela não traz
   a pasta cliente, o número do processo repete nessa coluna. Quando não traz o
   réu, a coluna fica vazia. Uma tabela sem cabeçalho também é aceita: o
   processo é o campo CNJ, a data é o campo de data e o executor é o campo com
   o nome do Fernando Henrique. */

const COLUNAS_DE_ENTRADA = [
    {
        chave: 'processo',
        apelidos: [
            'NUMERO ATUAL DO PROCESSO',
            'NUMERO DO PROCESSO ATUAL',
            'NUMERO DO PROCESSO',
            'NUMERO PROCESSO',
            'NUM PROCESSO',
            'N PROCESSO',
            'N DO PROCESSO',
            'PROCESSO',
            'NUM PROC',
            'N PROC',
            'NUMERO CNJ',
            'PROCESSO CNJ',
            'CNJ'
        ],
        reconhece: (rotulo) => rotulo.includes('PROCESSO') && !rotulo.includes('PASTA')
    },
    {
        chave: 'pasta',
        apelidos: [
            'PASTA CLIENTE',
            'PASTA DO CLIENTE',
            'PASTA CLI',
            'NUM CLI',
            'N CLI',
            'NUMERO CLIENTE',
            'NUMERO DO CLIENTE',
            'NUM CLIENTE',
            'PASTA'
        ],
        reconhece: (rotulo) => rotulo.includes('PASTA') && rotulo.includes('CLIENTE')
    },
    {
        chave: 'reu',
        apelidos: [
            'PARTE RE',
            'PARTE REU',
            'REU',
            'NOME DO CLIENTE',
            'NOME CLIENTE',
            'CLIENTE SEGMENTO',
            'CLIENTE',
            'CARTEIRA',
            'SEGMENTO'
        ],
        reconhece: (rotulo) => (rotulo.includes('PARTE RE') && rotulo.length <= 10)
            || (rotulo.includes('CLIENTE') && !rotulo.includes('PASTA'))
    },
    {
        chave: 'data',
        apelidos: [
            'DATA ENTRADA',
            'DATA DE ENTRADA',
            'DATA DE CADASTRO',
            'DATA CADASTRO',
            'DATA DA CONTRATACAO',
            'DATA DE CONTRATACAO',
            'DATA CONTRATACAO',
            'CONTRATACAO',
            'DATA DO CONTRATO',
            'DATA CONTRATO',
            'CONTRATO',
            'DATA'
        ],
        reconhece: (rotulo) => rotulo.includes('DATA')
            || rotulo.includes('CONTRATACAO')
            || rotulo.includes('CONTRATO')
    },
    {
        chave: 'executor',
        apelidos: [
            'EXECUTOR',
            'EXECUTORES',
            'EXECUTORA',
            'EXECUTOR A',
            'RESPONSAVEL',
            'RESPONSAVEIS',
            'ADVOGADO',
            'ADVOGADOS'
        ],
        reconhece: (rotulo) => rotulo.includes('EXECUTOR')
            || rotulo.includes('RESPONSAVEL')
            || rotulo === 'ADVOGADO'
    }
];

const CABECALHOS_BASE = ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação'];
const DELIMITADORES = ['\t', ';', '|', ',', '  '];
const EXECUTOR_ALVO = 'FERNANDO HENRIQUE';
const MENSAGEM_TABELA = 'Não foi possível reconhecer a tabela. Cole uma tabela com cabeçalho ou uma linha com processo, pasta cliente, réu e data.';
const TITULOS_BASE = new Set(CABECALHOS_BASE.map(normalizarRotulo));
let cabecalhosAtuais = [];
let linhasAtuais = [];
let textoCopia = '';
let estatisticasAtuais = { ignoradas: 0, semPasta: 0, semReu: 0, semData: 0 };

function normalizarTexto(valor) {
    return String(valor ?? '')
        .replace(/\u00a0/g, ' ')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarRotulo(valor) {
    return normalizarTexto(valor).replace(/[^A-Z0-9]+/g, ' ').trim();
}

function dataFormatada(dia, mes, ano) {
    const diaNumero = Number(dia);
    const mesNumero = Number(mes);
    const anoNumero = Number(ano);
    if (!Number.isInteger(diaNumero) || !Number.isInteger(mesNumero) || !Number.isInteger(anoNumero)) return null;
    if (anoNumero < 1900 || anoNumero > 2200 || mesNumero < 1 || mesNumero > 12 || diaNumero < 1) return null;
    const ultimoDia = new Date(Date.UTC(anoNumero, mesNumero, 0)).getUTCDate();
    if (diaNumero > ultimoDia) return null;
    return `${String(diaNumero).padStart(2, '0')}/${String(mesNumero).padStart(2, '0')}/${anoNumero}`;
}

/** Data no formato dd/mm/aaaa; null quando o valor não é uma data reconhecida. */
function dataNormalizada(valor) {
    const texto = String(valor ?? '').trim();
    if (!texto) return null;
    let achado = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?:[T\s].*)?$/.exec(texto);
    if (achado) return dataFormatada(achado[3], achado[2], achado[1]);
    achado = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:\s+.*)?$/.exec(texto);
    if (achado) {
        let ano = achado[3];
        if (ano.length === 2) ano = String(Number(ano) > 68 ? 1900 + Number(ano) : 2000 + Number(ano));
        return dataFormatada(achado[1], achado[2], ano);
    }
    if (/^\d{4,5}(?:[.,]\d+)?$/.test(texto)) {
        const numero = Number(texto.replace(',', '.'));
        if (numero >= 20000 && numero <= 80000) {
            const data = new Date(Date.UTC(1899, 11, 30) + Math.floor(numero) * 86400000);
            return dataFormatada(data.getUTCDate(), data.getUTCMonth() + 1, data.getUTCFullYear());
        }
    }
    return null;
}

function normalizarData(valor) {
    return dataNormalizada(valor) ?? String(valor ?? '').trim();
}

function normalizarProcesso(valor) {
    const bruto = String(valor ?? '').trim().replace(/^['"]+/, '');
    if (!bruto) return '';
    return formatCnj(bruto) || bruto;
}

function normalizarPasta(valor) {
    return String(valor ?? '').trim().replace(/^['"]+/, '').replace(/\s+/g, ' ');
}

function normalizarReu(valor) {
    return String(valor ?? '').trim().replace(/\s+/g, ' ');
}

function prepararLinhas(texto) {
    return String(texto ?? '')
        .replace(/^\uFEFF/, '')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((linha) => linha.replace(/\u00a0/g, ' ').replace(/^\s*>\s?/, ''))
        .filter((linha) => linha.trim() !== '');
}

function dividirLinha(linha, delimitador) {
    if (delimitador === '  ') {
        return linha.trim().split(/ {2,}/).map((parte) => parte.trim());
    }
    const campos = [];
    let atual = '';
    let dentroDeAspas = false;
    for (let indice = 0; indice < linha.length; indice += 1) {
        const caractere = linha[indice];
        if (caractere === '"') {
            if (dentroDeAspas && linha[indice + 1] === '"') {
                atual += '"';
                indice += 1;
            } else {
                dentroDeAspas = !dentroDeAspas;
            }
        } else if (caractere === delimitador && !dentroDeAspas) {
            campos.push(atual);
            atual = '';
        } else {
            atual += caractere;
        }
    }
    campos.push(atual);
    return campos.map((parte) => parte.trim());
}

function encontrarColuna(celulas, coluna) {
    for (const apelido of coluna.apelidos) {
        const indice = celulas.indexOf(apelido);
        if (indice >= 0) return indice;
    }
    return celulas.findIndex(coluna.reconhece);
}

function mapearColunas(celulas) {
    const mapa = {};
    for (const coluna of COLUNAS_DE_ENTRADA) {
        mapa[coluna.chave] = encontrarColuna(celulas, coluna);
    }
    return mapa;
}

function reconhecerCabecalho(linha) {
    let melhor = null;
    for (const delimitador of DELIMITADORES) {
        const originais = dividirLinha(linha, delimitador);
        const celulas = originais.map((celula) => normalizarRotulo(celula));
        const mapa = mapearColunas(celulas);
        const encontradas = Object.values(mapa).filter((indice) => indice >= 0).length;
        if (mapa.processo >= 0 && encontradas >= 2 && (!melhor || encontradas > melhor.encontradas)) {
            melhor = { delimitador, originais, celulas, mapa, encontradas };
        }
    }
    return melhor;
}

function ehFernando(valor) {
    return normalizarTexto(valor).includes(EXECUTOR_ALVO);
}

function ehSemAdvogado(valor) {
    const texto = normalizarTexto(valor);
    return texto === 'SEM ADVOGADO' || texto === 'SEM ADV';
}

function pareceStatus(valor) {
    return /^(AGUARDANDO|CONCLUIDO|PENDENTE|EM ANDAMENTO|BAIXADO|DISTRIBUIDO|CONECTAJUR|CANCELADO|ARQUIVADO)\b/i.test(String(valor ?? '').trim());
}

function valorNaColuna(campos, indice) {
    return indice >= 0 ? String(campos[indice] ?? '').trim() : '';
}

function indicesDoMapa(mapa) {
    return new Set(Object.values(mapa).filter((indice) => indice >= 0));
}

function extrasDoCabecalho(cabecalho, extrasConhecidos) {
    const usados = indicesDoMapa(cabecalho.mapa);
    const extras = [];
    cabecalho.originais.forEach((original, indice) => {
        if (usados.has(indice)) return;
        const titulo = String(original ?? '').trim();
        const chave = normalizarRotulo(titulo);
        if (!titulo || !chave || TITULOS_BASE.has(chave)) return;
        if (!extrasConhecidos.has(chave)) extrasConhecidos.set(chave, { chave, titulo });
        extras.push({ chave, indice });
    });
    return extras;
}

function processarLinhaComCabecalho(linha, bloco, opcoes = {}) {
    const campos = dividirLinha(linha, bloco.delimitador);
    const processoBruto = valorNaColuna(campos, bloco.mapa.processo);
    const processo = normalizarProcesso(processoBruto);
    if (!processo || !/\d/.test(processo)) return null;

    const executor = valorNaColuna(campos, bloco.mapa.executor);
    if (bloco.mapa.executor >= 0 && !ehFernando(executor)) return { ignorada: true };

    let pasta = normalizarPasta(valorNaColuna(campos, bloco.mapa.pasta)) || processo;
    // Se o cabeçalho tem PASTA CLIENTE, ela é a fonte da pasta cliente, mesmo
    // que o apelido genérico "Pasta" tenha casado outra coluna.
    const indicePastaCliente = bloco.celulas.findIndex((rotulo) => rotulo.includes('PASTA') && rotulo.includes('CLIENTE'));
    if (indicePastaCliente >= 0) {
        const pastaCliente = normalizarPasta(valorNaColuna(campos, indicePastaCliente));
        if (pastaCliente) pasta = pastaCliente;
    }

    let reu = normalizarReu(valorNaColuna(campos, bloco.mapa.reu));
    const data = normalizarData(valorNaColuna(campos, bloco.mapa.data));

    const extras = new Map();
    for (const extra of bloco.extras) {
        const valor = String(campos[extra.indice] ?? '').trim();
        if (valor && !extras.has(extra.chave)) extras.set(extra.chave, valor);
    }

    // "SEM ADVOGADO" pertence à coluna ADV RESPONSÁVEL. Se a célula de réu
    // veio deslocada da planilha, o valor não pode contaminar a coluna Réu.
    if (ehSemAdvogado(reu)) {
        const chaveAdv = 'ADV RESPONSAVEL';
        const temColunaAdv = bloco.extras.some((extra) => extra.chave === chaveAdv);
        if (temColunaAdv && !extras.has(chaveAdv)) extras.set(chaveAdv, reu);
        reu = '';
    }

    // Se o mapeamento de réu caiu em ADV ou ficou vazio, use a coluna
    // CLIENTE(segmento) da mesma linha.
    if (!reu) {
        const indiceCliente = bloco.celulas.findIndex((rotulo) => rotulo.includes('CLIENTE') && !rotulo.includes('PASTA'));
        if (indiceCliente >= 0) {
            const cliente = normalizarReu(valorNaColuna(campos, indiceCliente));
            if (cliente && !ehSemAdvogado(cliente)) reu = cliente;
        }
    }

    const reuManual = normalizarReu(opcoes.reuPadrao || '');
    if (reuManual) reu = reuManual;

    return { registro: { base: [processo, pasta, reu, data], extras } };
}

function dividirLinhaAutomatica(linha) {
    for (const delimitador of DELIMITADORES) {
        const campos = dividirLinha(linha, delimitador);
        if (campos.length >= 3) return { delimitador, campos };
    }
    return null;
}

function processarLinhaSemCabecalho(linha, opcoes = {}) {
    const partes = dividirLinhaAutomatica(linha);
    if (!partes || partes.campos.length < 3) return null;
    const campos = partes.campos;
    const indiceProcessoFormatado = campos.findIndex((campo) => /^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$/.test(campo.trim()));
    const indiceProcesso = indiceProcessoFormatado >= 0
        ? indiceProcessoFormatado
        : campos.findIndex((campo) => cnjDigits(campo).length === 20);
    if (indiceProcesso < 0) return null;
    const indiceData = campos.findIndex((campo) => dataNormalizada(campo) !== null);
    if (indiceData < 0) return null;
    const indiceExecutor = campos.findIndex((campo) => ehFernando(campo));
    if (indiceExecutor < 0) return { ignorada: true };

    const processoBruto = campos[indiceProcesso];
    const processo = normalizarProcesso(processoBruto);
    const usados = new Set([indiceProcesso, indiceData, indiceExecutor]);

    let indicePasta = -1;
    for (let indice = 0; indice < campos.length; indice += 1) {
        if (usados.has(indice)) continue;
        const valor = campos[indice].trim();
        if (!valor || !/\d/.test(valor)) continue;
        if (/^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$/.test(valor)) continue;
        if (dataNormalizada(valor) !== null) continue;
        if (pareceStatus(valor)) continue;
        if (indicePasta < 0 || Math.abs(indice - indiceProcesso) < Math.abs(indicePasta - indiceProcesso)) {
            indicePasta = indice;
        }
    }

    let indiceReu = -1;
    for (let indice = indiceExecutor - 1; indice >= 0; indice -= 1) {
        if (usados.has(indice) || indice === indicePasta) continue;
        const valor = campos[indice].trim();
        if (!valor || pareceStatus(valor) || ehSemAdvogado(valor)) continue;
        if (dataNormalizada(valor) !== null) continue;
        if (cnjDigits(valor).length === 20) continue;
        indiceReu = indice;
        break;
    }

    const pasta = normalizarPasta(indicePasta >= 0 ? campos[indicePasta] : '') || processo;
    const reuBruto = normalizarReu(indiceReu >= 0 ? campos[indiceReu] : '');
    const reuTabela = ehSemAdvogado(reuBruto) ? '' : reuBruto;
    const reu = normalizarReu(opcoes.reuPadrao || '') || reuTabela;
    const data = normalizarData(campos[indiceData]);

    return { registro: { base: [processo, pasta, reu, data], extras: new Map() } };
}

function montarResultado(registros, ignoradas, extrasConhecidos) {
    const extras = [...extrasConhecidos.values()];
    const extrasFinais = registros.length
        ? extras.filter((extra) => registros.some((registro) => (registro.extras.get(extra.chave) || '') !== ''))
        : extras;
    const headers = CABECALHOS_BASE.concat(extrasFinais.map((extra) => extra.titulo));
    const rows = registros.map((registro) => registro.base.concat(
        extrasFinais.map((extra) => registro.extras.get(extra.chave) || '')
    ));
    return {
        headers,
        rows,
        ignoradas,
        semPasta: rows.filter((linha) => !linha[1]).length,
        semReu: rows.filter((linha) => !linha[2]).length,
        semData: rows.filter((linha) => !linha[3]).length
    };
}

function analisarEntrada(texto, opcoes = {}) {
    const linhas = prepararLinhas(texto);
    const extras = new Map();
    if (!linhas.length) return montarResultado([], 0, extras);

    const registros = [];
    let ignoradas = 0;
    let bloco = null;
    let achouCabecalho = false;

    for (const linha of linhas) {
        const cabecalho = reconhecerCabecalho(linha);
        if (cabecalho) {
            achouCabecalho = true;
            bloco = {
                ...cabecalho,
                extras: extrasDoCabecalho(cabecalho, extras)
            };
            continue;
        }
        if (!bloco) continue;
        const resultado = processarLinhaComCabecalho(linha, bloco, opcoes);
        if (!resultado) continue;
        if (resultado.ignorada) {
            ignoradas += 1;
            continue;
        }
        registros.push(resultado.registro);
    }

    if (achouCabecalho) return montarResultado(registros, ignoradas, extras);

    for (const linha of linhas) {
        const resultado = processarLinhaSemCabecalho(linha, opcoes);
        if (!resultado) continue;
        if (resultado.ignorada) {
            ignoradas += 1;
            continue;
        }
        registros.push(resultado.registro);
    }

    if (registros.length || ignoradas) return montarResultado(registros, ignoradas, extras);
    return { error: MENSAGEM_TABELA };
}

function contar(valor, singular, plural) {
    return `${valor} ${valor === 1 ? singular : plural}`;
}

function mostrarErro(mensagem) {
    document.getElementById('resultsSection').classList.remove('hidden');
    const erro = document.getElementById('errorMessage');
    erro.textContent = mensagem;
    erro.classList.remove('hidden');
}

/** Acrescenta as linhas novas à tabela. Cabeçalho novo entra no fim. */
function mesclarResultado(resultado) {
    if (!cabecalhosAtuais.length) {
        cabecalhosAtuais = resultado.headers.slice();
        linhasAtuais = resultado.rows.map((linha) => linha.slice());
        return;
    }

    const indices = new Map(cabecalhosAtuais.map((titulo, indice) => [normalizarRotulo(titulo), indice]));
    const headers = cabecalhosAtuais.slice();
    const destinos = resultado.headers.map((titulo) => {
        const chave = normalizarRotulo(titulo);
        if (indices.has(chave)) return indices.get(chave);
        const indice = headers.length;
        headers.push(titulo);
        indices.set(chave, indice);
        return indice;
    });

    if (headers.length > cabecalhosAtuais.length) {
        for (const linha of linhasAtuais) {
            while (linha.length < headers.length) linha.push('');
        }
    }

    for (const linha of resultado.rows) {
        const alinhada = new Array(headers.length).fill('');
        resultado.headers.forEach((titulo, indice) => {
            alinhada[destinos[indice]] = linha[indice] ?? '';
        });
        linhasAtuais.push(alinhada);
    }
    cabecalhosAtuais = headers;
}

function renderTabela() {
    const secao = document.getElementById('resultsSection');
    const resultados = document.getElementById('results');
    const resumo = document.getElementById('resultSummary');
    const erro = document.getElementById('errorMessage');
    const aviso = document.getElementById('warningMessage');
    const copiar = document.getElementById('copyButton');
    const csv = document.getElementById('csvButton');

    secao.classList.remove('hidden');
    erro.classList.add('hidden');
    erro.textContent = '';
    resumo.textContent = `${contar(linhasAtuais.length, 'linha na tabela', 'linhas na tabela')}.`;

    const avisos = [];
    if (estatisticasAtuais.ignoradas) {
        avisos.push(`${contar(estatisticasAtuais.ignoradas, 'linha ignorada', 'linhas ignoradas')} por outro executor.`);
    }
    if (estatisticasAtuais.semPasta) {
        avisos.push(`${contar(estatisticasAtuais.semPasta, 'linha sem Pasta Cliente', 'linhas sem Pasta Cliente')}.`);
    }
    if (estatisticasAtuais.semReu) {
        avisos.push(`${contar(estatisticasAtuais.semReu, 'linha sem Réu', 'linhas sem Réu')}.`);
    }
    if (estatisticasAtuais.semData) {
        avisos.push(`${contar(estatisticasAtuais.semData, 'linha sem data', 'linhas sem data')}.`);
    }
    aviso.textContent = avisos.join(' ');
    aviso.classList.toggle('hidden', avisos.length === 0);

    textoCopia = linhasAtuais.length
        ? linhasAtuais.map((linha) => linha.slice(0, 4).join('\t')).join('\n')
        : '';
    copiar.disabled = !linhasAtuais.length;
    csv.disabled = !linhasAtuais.length;

    resultados.innerHTML = '';
    resultados.appendChild(createTable(cabecalhosAtuais, linhasAtuais));
}

async function copiarResultado() {
    if (!textoCopia) return;
    const botao = document.getElementById('copyButton');
    try {
        await navigator.clipboard.writeText(textoCopia);
    } catch (erro) {
        const area = document.createElement('textarea');
        area.value = textoCopia;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
    }
    botao.textContent = 'Copiado';
    window.setTimeout(() => { botao.textContent = 'Copiar TSV'; }, 1600);
}

function campoCsv(valor) {
    const texto = String(valor ?? '');
    return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

function gerarCsv(cabecalhos, linhas) {
    const todas = [cabecalhos, ...linhas];
    return `\uFEFF${todas.map((linha) => linha.map(campoCsv).join(';')).join('\n')}`;
}

function doisDigitos(valor) {
    return String(valor).padStart(2, '0');
}

function nomeCsv(agora = new Date()) {
    const dia = `${doisDigitos(agora.getDate())}-${doisDigitos(agora.getMonth() + 1)}-${agora.getFullYear()}`;
    const hora = `${doisDigitos(agora.getHours())}-${doisDigitos(agora.getMinutes())}`;
    return `contratacoes_${dia}_${hora}.csv`;
}

function baixarCsv() {
    if (!linhasAtuais.length) return;
    const blob = new Blob([gerarCsv(cabecalhosAtuais, linhasAtuais)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeCsv();
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

function limparEntrada() {
    const input = document.getElementById('toolInput');
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
}

function limpar() {
    document.getElementById('toolInput').value = '';
    document.getElementById('reuPadrao').value = '';
    document.getElementById('resultsSection').classList.add('hidden');
    const erro = document.getElementById('errorMessage');
    erro.classList.add('hidden');
    erro.textContent = '';
    const aviso = document.getElementById('warningMessage');
    aviso.classList.add('hidden');
    aviso.textContent = '';
    document.getElementById('results').innerHTML = '';
    document.getElementById('resultSummary').textContent = '';
    const copiar = document.getElementById('copyButton');
    copiar.textContent = 'Copiar TSV';
    copiar.disabled = true;
    document.getElementById('csvButton').disabled = true;
    cabecalhosAtuais = [];
    linhasAtuais = [];
    textoCopia = '';
    estatisticasAtuais = { ignoradas: 0, semPasta: 0, semReu: 0, semData: 0 };
    document.getElementById('toolInput').focus();
}

function processar() {
    const opcoes = {
        reuPadrao: document.getElementById('reuPadrao').value.trim()
    };
    const resultado = analisarEntrada(document.getElementById('toolInput').value, opcoes);
    if (resultado.error) {
        mostrarErro(resultado.error);
        return;
    }
    mesclarResultado(resultado);
    estatisticasAtuais.ignoradas += resultado.ignoradas;
    estatisticasAtuais.semPasta += resultado.semPasta;
    estatisticasAtuais.semReu += resultado.semReu;
    estatisticasAtuais.semData += resultado.semData;
    renderTabela();
}

document.getElementById('runButton').addEventListener('click', processar);
document.getElementById('copyButton').addEventListener('click', copiarResultado);
document.getElementById('csvButton').addEventListener('click', baixarCsv);
document.getElementById('clearInputButton').addEventListener('click', limparEntrada);
document.getElementById('clearButton').addEventListener('click', limpar);
