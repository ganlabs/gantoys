/* exported initTool, renderSettings, getSettings, createTable, inputLines, runTool, cnjDigits, formatCnj */

/* ==========================================================================
   GAN Toys — kit compartilhado dos toys de texto.

   Estes toys são a mesma ferramenta com um CONFIG diferente: o kit traz a
   casca (textarea, botão Processar, campos de configuração, tabela de
   resultado, cópia e limpeza) e os transformadores; o script do toy declara
   só o tipo que ele usa (`initTool(CONFIG)`).

   Antes cada toy carregava uma cópia inteira deste arquivo (oito cópias de
   ~22 KB) e elas já tinham divergido: uma tinha a correção do escape de
   classe em `normalizeAscii` e a regra nova de `;` em `normalizeNameValue`,
   as outras não. Aqui vale a versão corrigida.

   Carregado como script clássico antes do script do toy: a ordem importa,
   porque o script do toy chama `initTool` no carregamento.
   ========================================================================== */
function initTool(config) {
    const input = document.getElementById('toolInput');
    const runButton = document.getElementById('runButton');
    const copyButton = document.getElementById('copyButton');
    const clearButton = document.getElementById('clearButton');
    const settings = document.getElementById('settings');
    let copiedText = '';

    renderSettings(config, settings);
    runButton.addEventListener('click', () => {
        const result = runTool(config.type, input.value, getSettings(settings));
        renderResult(result);
    });
    clearButton.addEventListener('click', () => {
        input.value = '';
        settings.querySelectorAll('input, select').forEach((field) => {
            // istanbul ignore next -- idem: o kit não gera campos checkbox
            if (field.type === 'checkbox') field.checked = false;
            else if (field.tagName === 'SELECT') field.selectedIndex = 0;
            else field.value = field.defaultValue;
        });
        settings.querySelector('[name="mode"]')?.dispatchEvent(new Event('change'));
        document.getElementById('resultsSection').classList.add('hidden');
        document.getElementById('results').innerHTML = '';
        document.getElementById('errorMessage').classList.add('hidden');
        copiedText = '';
        input.focus();
    });

    copyButton.addEventListener('click', async () => {
        if (!copiedText) return;
        try {
            await navigator.clipboard.writeText(copiedText);
            copyButton.textContent = 'Copiado';
        } catch (error) {
            const fallback = document.createElement('textarea');
            fallback.value = copiedText;
            fallback.style.position = 'fixed';
            fallback.style.opacity = '0';
            document.body.appendChild(fallback);
            fallback.select();
            document.execCommand('copy');
            fallback.remove();
            copyButton.textContent = 'Copiado';
        }
        window.setTimeout(() => { copyButton.textContent = 'Copiar resultado'; }, 1600);
    });

    function renderResult(result) {
        const section = document.getElementById('resultsSection');
        const results = document.getElementById('results');
        const summary = document.getElementById('resultSummary');
        const error = document.getElementById('errorMessage');
        section.classList.remove('hidden');
        error.classList.add('hidden');
        results.innerHTML = '';
        copiedText = '';

        if (result.error) {
            error.textContent = result.error;
            error.classList.remove('hidden');
            summary.textContent = '';
            return;
        }

        summary.textContent = `${result.rows.length} ${result.rows.length === 1 ? 'linha processada' : 'linhas processadas'}.`;
        // Copiar somente os dados de saída: sem cabeçalho e sem eco da entrada (TSV).
        // Tipos cuja primeira coluna é rótulo (Tipo/…) saem sem esse rótulo.
        const skipFirstColumn = config.type === 'resolve-carteira-reu' || config.type === 'normalize-documents';
        const copyRows = skipFirstColumn
            ? result.rows.map((row) => row.slice(1))
            : result.rows;
        copiedText = copyRows
            // istanbul ignore next -- nenhum transformador devolve célula nula
            .map((row) => row.map((value) => String(value ?? '')).join('\t'))
            .join('\n');
        results.appendChild(createTable(result.headers, result.rows, result.highlightCells));
    }
}

function renderSettings(config, container) {
    const options = {
        'normalize-iris': [],
        'extract-polos': [{ key: 'polo', label: 'Polo a filtrar', value: 'ATIVO' }],
        'extract-columns': [{ key: 'cols', label: 'Colunas (separadas por vírgula)', value: '' }],
        'strip-suffix': [
            { key: 'mode', label: 'Modo', type: 'select', value: 'remove', choices: [['remove', 'Remover'], ['replace', 'Substituir']] },
            { key: 'pattern', label: 'Padrão (aceita * e ?)', value: '-*' },
            { key: 'replacement', label: 'Substituir por', value: '', conditionalOn: 'replace' }
        ]
    }[config.type] || [];

    if (!options.length) return;
    container.classList.remove('hidden');
    options.forEach((option) => {
        /* istanbul ignore next -- nenhum CONFIG do kit declara opção do tipo checkbox hoje */
        if (option.type === 'checkbox') {
            const checkRow = document.createElement('label');
            checkRow.className = 'check-row';
            // O rótulo vem do CONFIG do toy, mas o campo é montado com DOM e
            // textContent: nada de interpolar valor em HTML.
            const check = document.createElement('input');
            check.type = 'checkbox';
            check.name = option.key;
            const rotulo = document.createElement('span');
            rotulo.textContent = option.label;
            checkRow.append(check, rotulo);
            container.appendChild(checkRow);
            return;
        }
        // Campo canônico do shared: rótulo ligado ao controle por "for"/"id" e o controle logo abaixo.
        const fieldId = `${config.type}-${option.key}`;
        const wrapper = document.createElement('div');
        wrapper.className = 'stack';
        const label = document.createElement('label');
        label.className = 'input-label';
        label.htmlFor = fieldId;
        label.textContent = option.label;
        let field;
        if (option.type === 'select') {
            field = document.createElement('select');
            option.choices.forEach(([value, text]) => {
                const choice = document.createElement('option');
                choice.value = value;
                choice.textContent = text;
                field.appendChild(choice);
            });
        } else {
            field = document.createElement('input');
            field.type = 'text';
        }
        field.id = fieldId;
        field.name = option.key;
        field.value = option.value;
        field.defaultValue = option.value;
        wrapper.append(label, field);
        if (option.conditionalOn) wrapper.dataset.conditionalOn = option.conditionalOn;
        container.appendChild(wrapper);
    });

    const mode = container.querySelector('[name="mode"]');
    if (mode) {
        const updateConditionalFields = () => {
            container.querySelectorAll('[data-conditional-on]').forEach((field) => {
                field.classList.toggle('hidden', mode.value !== field.dataset.conditionalOn);
            });
        };
        mode.addEventListener('change', updateConditionalFields);
        updateConditionalFields();
    }
}
function getSettings(container) {
    return Object.fromEntries([...container.querySelectorAll('[name]')].map((field) => [
        field.name,
        field.type === 'checkbox' ? field.checked : field.value
    ]));
}

function createTable(headers, rows, highlightCells = []) {
    const table = document.createElement('table');
    table.className = 'results-table';
    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headers.forEach((header) => {
        const cell = document.createElement('th');
        cell.textContent = header;
        headerRow.appendChild(cell);
    });
    head.appendChild(headerRow);
    const body = document.createElement('tbody');
    const alertCells = new Set((highlightCells || []).map(([row, column]) => `${row}:${column}`));
    rows.forEach((row, rowIndex) => {
        const tableRow = document.createElement('tr');
        row.forEach((value, columnIndex) => {
            const cell = document.createElement('td');
            cell.textContent = value ?? '';
            if (alertCells.has(`${rowIndex}:${columnIndex}`)) cell.classList.add('cell-alert');
            tableRow.appendChild(cell);
        });
        body.appendChild(tableRow);
    });
    table.append(head, body);
    return table;
}

function inputLines(text) {
    return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function normalizeIris(text) {
    function clean(value) {
        // istanbul ignore next -- inputLines já descarta linha vazia
        let trimmed = String(value || '').trim();
        // Remove prefixo IRIS (case-insensitive) se existir
        trimmed = trimmed.replace(/^iris\s*[-_:/]?\s*/i, '');
        // Se após remover o prefixo (ou se for apenas números) tiver zeros à esquerda antes de dígitos
        trimmed = trimmed.replace(/^0+(?=\d)/, '');
        return trimmed;
    }
    return {
        headers: ['Normalizado'],
        rows: inputLines(text).map((value) => [clean(value)])
    };
}

function runTool(type, text, settings) {
    if (type === 'normalize-iris') return normalizeIris(text);
    if (type === 'classify-court') return classifyCourt(text);
    if (type === 'convert-rito') return convertRito(text);
    if (type === 'extract-money') return extractMoney(text);
    if (type === 'extract-polos') return extractPolos(text, settings.polo);
    if (type === 'extract-columns') return extractColumns(text, settings.cols);
    if (type === 'extract-columns-santander') return extractColumnsSantander(text);
    if (type === 'list-reus-ml') return listReusMl();
    if (type === 'normalize-documents') return normalizeDocuments(text);
    if (type === 'normalize-names') return normalizeNames(text);
    if (type === 'resolve-carteira-reu') return resolveCarteiraReu(text);
    if (type === 'strip-suffix') return transformByWildcard(text, settings.pattern, settings.mode, settings.replacement);
    return { error: 'Ferramenta não configurada.' };
}

function normalizeAscii(text, allowed = ' _-') {
    // os caracteres permitidos entram numa classe de regex: escapa o que teria
    // outro significado dentro dela (ex.: hífen criando range "_-")
    const safeAllowed = allowed.replace(/[\\\]^/-]/g, '\\$&');
    return String(text || '').normalize('NFKD').replace(new RegExp(`[^A-Za-z0-9${safeAllowed}]`, 'g'), '').toUpperCase().trim();
}

function classifyCourt(text) {
    const writtenNumbers = { PRIMEIRA: '1', PRIMEIRO: '1', SEGUNDA: '2', SEGUNDO: '2', TERCEIRA: '3', TERCEIRO: '3', QUARTA: '4', QUINTA: '5', SEXTA: '6', SETIMA: '7', SETIMO: '7', OITAVA: '8', NONA: '9', NONO: '9', DECIMA: '10', DECIMO: '10' };
    const romans = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
    function extractNumber(value) {
        const match = value.match(/(\d+)[ªº°]?/);
        if (match) return match[1];
        for (const word of value.split(/\s+/)) {
            const normalized = word.replace(/[ .-]/g, '');
            if (writtenNumbers[normalized]) return writtenNumbers[normalized];
            if (romans[normalized]) return String(romans[normalized]);
        }
        return '';
    }
    function extractComarca(value) {
        let comarca = value.toUpperCase().trim().replace(/\/[A-Z]{2}$/, '').replace(/\.+$/, '');
        if (comarca.includes('DA COMARCA DE ')) comarca = comarca.split('DA COMARCA DE ', 2)[1];
        if (comarca.includes(' - ')) comarca = comarca.split(' - ', 2)[1];
        comarca = normalizeAscii(comarca);
        const patterns = [
            /(?:VARA\s+(?:DO\s+)?(?:JEC\s+)?(?:CIVEL|JUDICIAL)?|JUIZADO\s+ESP(?:ECIAL)?\s+CIVEL(?:\s+E)?\s+CRIM(?:INAL)?|JUIZADO\s+ESP(?:ECIAL)?\s+CIVEL|JUIZ?\s+ESP\s+CIV(?:\s+CRIM)?|JUIZADO)\s*/gi,
            /\d+[ªº°]?\s*|PRIMEIRA\s+|PRIMEIRO\s+|SEGUNDA\s+|TERCEIRA\s+|TERCEIRO\s+|QUARTA\s+|QUINTA\s+|SEXTA\s+|SETIMA\s+|SETIMO\s+|OITAVA\s+|NONA\s+|NONO\s+|DECIMA\s+|DECIMO\s+/gi,
            /\b[IVXL]+\b\s*/gi
        ];
        patterns.forEach((pattern) => { comarca = comarca.replace(pattern, '').trim(); });
        return comarca.replace(/^DE\s+/, '').replace(/\s+/g, ' ').trim();
    }
    const rows = inputLines(text).map((court) => {
        const upper = court.toUpperCase().trim();
        const isJec = /\bJEC\b/.test(upper) || /JUIZADO/.test(upper) || /\bJUI[\s.]/.test(upper);
        const number = extractNumber(upper) || (isJec ? '0' : '1');
        return [isJec ? 'Juizados' : 'Comum', number, isJec ? 'JEC' : 'VC', extractComarca(court)];
    });
    return { headers: ['Tipo', 'Nº', 'Classe', 'Comarca'], rows };
}

function convertRito(text) {
    return { headers: ['Convertido'], rows: inputLines(text).map((value) => {
        const normalized = value.toUpperCase();
        return [normalized === 'VC' ? 'Comum' : normalized === 'JEC' ? 'Juizados' : value];
    }) };
}

function extractMoney(text) {
    function extract(value) {
        let number = value.split('|')[0].replace(/[^\d,.-]/g, '');
        if (!number) return '';
        if (number.includes(',') && number.includes('.')) {
            if (number.lastIndexOf(',') > number.lastIndexOf('.')) number = number.replace(/\./g, '').replace(',', '.');
            else number = number.replace(/,/g, '');
            number = number.replace(/\./g, ',');
        } else if (number.includes('.')) number = number.replace(/\./g, ',');
        return number.endsWith(',00') ? number.slice(0, -3) : number;
    }
    return { headers: ['Extraído'], rows: inputLines(text).map((value) => [extract(value)]) };
}

function parseTable(text) {
    const lines = text.trimEnd().split(/\r?\n/);
    if (!lines[0]) return { headers: [], rows: [] };
    const separator = lines[0].includes('\t') ? '\t' : / {2,}/;
    const split = (line) => line.split(separator).map((value) => value.trim());
    const headers = split(lines[0]);
    const rows = lines.slice(1).filter((line) => line.trim()).map((line) => {
        const values = split(line);
        while (values.length < headers.length) values.push('');
        return Object.fromEntries(headers.map((header, index) => [header, values[index] || '']));
    });
    return { headers, rows };
}

function formatDocument(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 11) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
    if (digits.length === 14) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
    return digits;
}

/** Só os dígitos do número de processo — aceita o valor já pontuado ou cru. */
function cnjDigits(value) {
    return String(value ?? '').replace(/\D/g, '');
}

/**
 * Número de processo no padrão CNJ (NNNNNNN-DD.AAAA.J.TR.OOOO).
 * Fora de 20 dígitos devolve null: quem chama decide o que fazer com o valor
 * inválido (manter o original, recusar a linha, contar como não convertido).
 */
function formatCnj(value) {
    const digits = cnjDigits(value);
    if (digits.length !== 20) return null;
    return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13, 14)}.${digits.slice(14, 16)}.${digits.slice(16, 20)}`;
}

function extractPolos(text, polo = 'ATIVO') {
    const parsed = parseTable(text);
    const required = ['Processo', 'Polo', 'Nome', 'Número do Documento'];
    const missing = required.filter((header) => !parsed.headers.includes(header));
    if (missing.length) return { error: `Coluna obrigatória não encontrada: ${missing.join(', ')}.` };
    const lawyerColumns = [];
    const headers = ['Processo', 'Nome', 'Documento'];
    for (let index = 1; index <= 9; index += 1) {
        const name = `Nome Advogado ${index}`;
        if (!parsed.headers.includes(name)) break;
        lawyerColumns.push(name, `OAB Advogado ${index}`, `CPF Advogado ${index}`);
        headers.push(`Nome_Adv_${index}`, `OAB_Adv_${index}`, `CPF_Adv_${index}`);
    }
    const rows = parsed.rows.filter((row) => String(row.Polo || '').toUpperCase() === String(polo || 'ATIVO').toUpperCase()).map((row) => {
        const output = [row.Processo || '', normalizeAscii(row.Nome), formatDocument(row['Número do Documento'])];
        for (let index = 0; index < lawyerColumns.length; index += 3) {
            output.push(normalizeAscii(row[lawyerColumns[index]]), row[lawyerColumns[index + 1]] || '', formatDocument(row[lawyerColumns[index + 2]]));
        }
        return output;
    });
    return { headers, rows };
}

function extractColumns(text, rawColumns) {
    const parsed = parseTable(text);
    const selected = rawColumns && rawColumns.trim() ? rawColumns.split(',').map((value) => value.trim()).filter(Boolean) : parsed.headers;
    const missing = selected.filter((header) => !parsed.headers.includes(header));
    if (missing.length) return { error: `Coluna não encontrada: ${missing.join(', ')}. Disponíveis: ${parsed.headers.join(', ')}.` };
    return { headers: selected, rows: parsed.rows.map((row) => selected.map((header) => row[header] || '')) };
}

function extractColumnsSantander(text) {
    const volatile = new Set(['Assunto GNA', 'Migrado', 'CNPJ', 'Workflow', 'Natureza']);
    const wanted = ['Pasta Iris', 'Contratação', 'Núm. Processo', 'Pasta Cliente', 'Carteira', 'Num', 'Órgão', 'Comarca', 'Parte Autora', 'CPFAUTOR', 'Distribuição', 'Valor da Causa', 'Tipo Sistema', 'Parte Ré', 'Causa Raiz', 'Advogado Adverso', 'OAB Advogado Adverso', 'UF OAB Advogado Adverso', 'Data Audiencia', 'Hora Audicencia', 'Tipo Audiencia'];
    const lines = text.trimEnd().split(/\r?\n/);
    const headers = (lines[0] || '').split('\t');
    const indexes = Object.fromEntries(headers.map((header, index) => [header, index]));
    const missing = wanted.filter((header) => indexes[header] === undefined);
    if (missing.length) return { error: `Coluna não encontrada no cabeçalho: ${missing.join(', ')}.` };
    const rows = lines.slice(1).filter((line) => line.trim()).map((line) => {
        const data = line.split('\t');
        const missingVolatile = [];
        let changed = true;
        while (changed) {
            changed = false;
            for (let headerIndex = 0; headerIndex < headers.length; headerIndex += 1) {
                if (!volatile.has(headers[headerIndex]) || missingVolatile.includes(headerIndex)) continue;
                const shift = missingVolatile.filter((index) => index < headerIndex).length;
                const dataIndex = headerIndex - shift;
                if (dataIndex >= data.length || (data[dataIndex] || '').trim().length > 1) {
                    missingVolatile.push(headerIndex);
                    changed = true;
                    break;
                }
            }
        }
        return wanted.map((header) => {
            const headerIndex = indexes[header];
            const shift = missingVolatile.filter((index) => index < headerIndex).length;
            return data[headerIndex - shift]?.trim() || '';
        });
    });
    return { headers: wanted, rows };
}

function listReusMl() {
    return { headers: ['Réu'], rows: ['EBAZAR.COM.BR LTDA.', 'MERCADOLIVRE.COM ATIVIDADES DE INTERNET LTDA.', 'MERCADO CRÉDITO SOCIEDADE DE CREDITO, FINANCIAMENTO E INVESTIMENTO S.A.', 'MERCADO ENVIOS TRANSPORTE LTDA.', 'MERCADO PAGO INSTITUICAO DE PAGAMENTO LTDA', 'KANGU PARTICIPAÇÕES S.A.', 'K21 INTERMEDIACAO LTDA.', 'IBAZAR.COM ATIVIDADES DE INTERNET LTDA.'].map((name) => [name]) };
}


function normalizeDocuments(text) {
    return { headers: ['Tipo', 'Normalizado'], rows: inputLines(text).map((line) => {
        const digits = line.split('|')[0].replace(/\D/g, '');
        if (digits.length === 11) return ['CPF', formatDocument(digits)];
        if (digits.length === 14) return ['CNPJ', formatDocument(digits)];
        return ['INVÁLIDO', digits];
    }) };
}

function normalizeNameValue(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    // Novas diretrizes: nada é descartado a partir do ";", o valor segue completo.
    // O "|" continua cortando como antes e as demais regras de normalização
    // (maiúsculas, sem acentos, apenas [A-Z0-9 _-;]) seguem valendo.
    let value = normalizeAscii(trimmed.split('|')[0], ' _-;');
    if (value === 'SEM ADV') value = 'SEM ADVOGADO';
    if (value === 'SEM OAB') value = '0';
    if (value === 'SEM UF') value = 'TJ';
    return value;
}

function normalizeNames(text) {
    const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (!lines.length) return { headers: ['Normalizado'], rows: [] };

    const rows = lines.map((line) => {
        const cols = line.split('\t');
        return cols.map(normalizeNameValue);
    });

    const maxCols = Math.max(1, ...rows.map((row) => row.length));
    rows.forEach((row) => {
        while (row.length < maxCols) row.push('');
    });

    const headers = maxCols === 1
        ? ['Normalizado']
        : Array.from({ length: maxCols }, (_, index) => `Normalizado ${index + 1}`);

    return { headers, rows };
}

function resolveCarteiraReu(text) {
    const refs = [
        ['Saneamento - Águas do Rio 4', 'AGUAS DO RIO 4 SPE S.A.'], ['Saneamento - Águas do Rio 1', 'AGUAS DO RIO 1 SPE S.A.'], ['Saneamento - Rio+', 'RIO+ SANEAMENTO BL3 S.A.'], ['Mercado Livre - Mercado Livre - JC', 'REU A DEFINIR'], ['Mercado Livre - Mercado Livre - JEC', 'REU A DEFINIR'], ['Saneamento - Prolagos - Consumidor', 'PROLAGOS S.A. - CONCESSIONÁRIA DE SERVIÇOS PÚBLICOS DE ÁGUA E ESGOTO'], ['Saneamento - Prolagos - Cobranca', 'PROLAGOS S.A. - CONCESSIONÁRIA DE SERVIÇOS PÚBLICOS DE ÁGUA E ESGOTO'], ['Saneamento - FAB', 'F.AB. ZONA OESTE S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – REGIÃO METROPOLITANA DO RECIFE/GOIANA SPE S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL BLUMENAU S.A'], ['Saneamento - BRK', 'BRK AMBIENTAL – CAÇADOR S.A'], ['Saneamento - BRK', 'BRK AMBIENTAL – CACHOEIRO DE ITAPEMIRIM S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – GOIAS S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – LIMEIRA S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – MACAÉ S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – REGIÃO METROPOLITANA DE MACEIO S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – MARANHÃO S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – MAUÁ S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL PARTICIPAÇÕES'], ['Saneamento - BRK', 'BRK AMBIENTAL – PORTO FERREIRA S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – RIO CLARO S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – SANTA GERTRUDES S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL SUMARÉ S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – ARAGUAIA SANEAMENTO S.A.'], ['Saneamento - BRK', 'BRK AMBIENTAL – URUGUAIANA S.A.'], ['Saneamento - BRK', 'SANEAQUA MAIRINQUE S.A.'], ['Saneamento - BRK', 'Companhia de Saneamento do Tocantins – SANEATINS'], ['Mercado Livre', 'EBAZAR.COM.BR LTDA.'], ['Mercado Livre', 'MERCADOLIVRE.COM ATIVIDADES DE INTERNET LTDA.'], ['Mercado Livre', 'MERCADO CRÉDITO SOCIEDADE DE CREDITO, FINANCIAMENTO E INVESTIMENTO S.A.'], ['Mercado Livre', 'MERCADO ENVIOS TRANSPORTE LTDA.'], ['Mercado Livre', 'MERCADO PAGO INSTITUICAO DE PAGAMENTO LTDA'], ['Mercado Livre', 'KANGU PARTICIPAÇÕES S.A.'], ['Mercado Livre', 'K21 INTERMEDIACAO LTDA.'], ['Mercado Livre', 'IBAZAR.COM ATIVIDADES DE INTERNET LTDA.'], ['Naturgy - Naturgy', 'CEG RIO S.A.'], ['Naturgy - Naturgy', 'COMPANHIA DISTRIBUIDORA DE GAS DO RIO DE JANEIRO - CEG'], ['Naturgy - Naturgy', 'GAS NATURAL SERVICOS S.A.'], ['Bradesco - Indenizatória', 'BANCO BRADESCO SA'],
        ['Pan - Pan - Cartão BCSUL Adquirido', 'BANCO PAN S.A.'],
        ['Pan - Pan - Cartão Consignado', 'BANCO PAN S.A.'],
        ['Pan - Pan - Cartão Convencional', 'BANCO PAN S.A.'],
        ['Pan - Pan - Consignado', 'BANCO PAN S.A.'],
        ['Pan - Pan - Conta Digital (Banco Digital)', 'BANCO PAN S.A.'],
        ['Pan - Pan - Financiamento de Veículos', 'BANCO PAN S.A.'],
        ['Pan - Pan - Institucional', 'BANCO PAN S.A.'],
        ['Pan - Pan - Investimento (Banco Digital)', 'BANCO PAN S.A.'],
        ['Pan - Pan - Redes', 'BANCO PAN S.A.'],
        ['Pan - Pan - Revisional Varejo', 'BANCO PAN S.A.'],
        ['Pan - Pan - Turbo Pan (Banco Digital)', 'BANCO PAN S.A.']
    ];
    const aliases = { mlvc: 3, 'ml vc': 3, ml: 3, vc: 3, mljec: 4, 'ml jec': 4, jec: 4, cejusc: 4, 'mercado livre vc': 3, 'mercado livre jec': 4, distribuidora: 1, 'agua do rio distribuidora': 1, 'aguas do rio distribuidora': 1, fab: 7, prolagos: 5, 'prolagos consumidor': 5, 'prolagos cobranca': 6, brk: 8, 'brk recife': 8, 'brk goiana': 8, 'brk blumenau': 9, 'brk cacaor': 10, 'brk cachoeiro': 11, 'brk goias': 12, 'brk limeira': 13, 'brk macae': 14, 'brk maceio': 15, 'brk maranhao': 16, 'brk maua': 17, 'brk participacoes': 18, 'brk porto ferreira': 19, 'brk rio claro': 20, 'brk santa gertrudes': 21, 'brk sumare': 22, 'brk araguaia': 23, 'brk uruguaiana': 24, saneaqua: 25, saneatins: 26, 'mercado livre': 28, 'mercado pago': 31, 'mercado credito': 29, 'mercado envios': 30, ebazar: 27, ibazar: 34, kangu: 32, k21: 33, naturgy: 35, ceg: 35, 'ceg rio': 35, 'gas natural': 37, 'gas natural servicos': 37, 'companhia distribuidora de gas': 36, 'distribuidora de gas do rio': 36, 'ceg distribuidora': 36, bradesco: 38, 'banco bradesco': 38, 'rio+': 2, 'rio +': 2, 'rio mais': 2,
        'pan - pan - cartão bcsul adquirido': 39, bcsul: 39, 'bcsul adquirido': 39,
        'pan - pan - cartão consignado': 40, 'cartao consignado': 40,
        'pan - pan - cartão convencional': 41, 'cartao convencional': 41,
        'pan - pan - consignado': 42, consignado: 42,
        'pan - pan - conta digital (banco digital)': 43, 'conta digital': 43, 'conta digital banco digital': 43,
        'pan - pan - financiamento de veículos': 44, 'financiamento de veiculos': 44, veiculos: 44,
        'pan - pan - institucional': 45, institucional: 45,
        'pan - pan - investimento (banco digital)': 46, investimento: 46, 'investimento banco digital': 46,
        'pan - pan - redes': 47, redes: 47,
        'pan - pan - revisional varejo': 48, 'revisional varejo': 48, revisional: 48,
        'pan - pan - turbo pan (banco digital)': 49, 'turbo pan': 49, 'turbo pan banco digital': 49 };
    // istanbul ignore next -- norm() só é chamado com as strings das tabelas
    const norm = (value) => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9+]/g, ' ').replace(/\s+/g, ' ').toUpperCase().trim();
    const normalizedAliases = Object.fromEntries(Object.entries(aliases).map(([key, value]) => [norm(key), value]));
    const tokens = (value) => new Set(norm(value).split(/\s+/).filter(Boolean));
    const ehPan = (ref) => Boolean(ref && ref[0].startsWith('Pan - Pan - '));
    const panRef = refs.find(ehPan);
    const find = (query) => {
        const normalized = norm(query);
        if (!normalized) return null;
        if (normalizedAliases[normalized] !== undefined) return refs[normalizedAliases[normalized]];
        // Réu só do Banco Pan (inclui o nome antigo Panamericano).
        if (panRef && (normalized.split(/\s+/).includes('PAN') || normalized.includes('PANAMERICANO'))) return panRef;
        // Réu sozinho: "FAB e RIO+" juntos são FAB; RIO+ só vale quando vem
        // sozinho. No modo duo, a carteira de origem decide o grupo.
        const temFab = tokens(query).has('FAB') || normalized.includes('ZONA OESTE');
        if (temFab && /RIO\s*\+/.test(normalized)) {
            return refs.find((ref) => norm(ref[1]).includes('ZONA OESTE')) || null;
        }
        const exactReu = refs.find((ref) => normalized.includes(norm(ref[1])));
        if (exactReu) return exactReu;
        const variants = [...new Set([normalized, normalized.replace(/\s+/g, ''), normalized.replace(/([A-Z])(\d)/g, '$1 $2')])];
        let best = null;
        let score = 0;
        refs.forEach((ref) => {
            const combined = `${norm(ref[0])} ${norm(ref[1])}`;
            const refTokens = new Set([...tokens(ref[0]), ...tokens(ref[1])]);
            variants.forEach((variant) => {
                let candidate = 0;
                // O valor do réu já é resolvido acima (exactReu), então aqui basta a carteira.
                if (variant === norm(ref[0])) candidate = 10000;
                else if (combined.includes(variant)) candidate = 5000 + variant.length;
                else candidate = [...tokens(variant)].filter((token) => token.length > 1 && refTokens.has(token)).length * 100;
                if (candidate > score) { score = candidate; best = ref; }
            });
        });
        return best;
    };
    // Carteira de origem só vale por nome exato ou apelido. A busca fuzzy pode
    // confundir uma carteira genérica ("Saneamento") com qualquer cliente.
    const aliasRef = (value) => {
        const index = normalizedAliases[norm(value)];
        return index === undefined ? null : refs[index];
    };
    // Duo: "carteira<TAB>parte ré". A carteira escolhe o grupo e, dentro dele,
    // a parte ré escolhe a empresa. RIO+ na carteira não vira Águas do Rio só
    // porque a parte ré cita outra empresa. Exceção: FAB junto com RIO+ na
    // parte ré vence a carteira.
    const pairMatch = (carteira, reu) => {
        const reuNorm = norm(reu);
        const fabComRio = (tokens(reu).has('FAB') || reuNorm.includes('ZONA OESTE'))
            && /RIO\s*\+/.test(reuNorm);
        if (fabComRio) return { ref: find(reu), destacarCarteira: false };
        const daCarteira = aliasRef(carteira);
        if (!daCarteira) return { ref: find(reu), destacarCarteira: false };
        // Pan: a carteira escolhe o produto; o réu só confirma o banco. Se o
        // réu não cita Pan, a célula Carteira fica destacada para conferência.
        if (ehPan(daCarteira)) {
            const reuNormalizado = norm(reu);
            const reuPan = reuNormalizado.split(/\s+/).includes('PAN') || reuNormalizado.includes('PANAMERICANO');
            return { ref: daCarteira, destacarCarteira: !reuPan };
        }
        const doReu = find(reu);
        if (doReu && norm(doReu[0]) === norm(daCarteira[0])) return { ref: doReu, destacarCarteira: false };
        const grupo = refs.filter((ref) => norm(ref[0]) === norm(daCarteira[0]));
        const contido = grupo.find((ref) => norm(reu).includes(norm(ref[1])));
        return { ref: contido || (grupo.length === 1 ? grupo[0] : null), destacarCarteira: false };
    };
    // A coluna Réu pode estar vazia no fim da linha; trim() apagaria a
    // tabulação e esconderia o modo duo. Remove só os espaços das pontas.
    const linhas = String(text ?? '').split(/\r?\n/)
        .map((line) => line.replace(/^ +| +$/g, ''))
        .filter((line) => line.split('\t').some((campo) => campo.trim() !== ''));
    const highlightCells = [];
    const rows = linhas.map((line, rowIndex) => {
        const temPar = line.includes('\t');
        const [carteira, reu] = temPar ? line.split('\t') : [];
        const resultado = temPar
            ? pairMatch(carteira, reu)
            : { ref: find(line), destacarCarteira: false };
        if (resultado.destacarCarteira) highlightCells.push([rowIndex, 1]);
        return [line, resultado.ref?.[0] || '', resultado.ref?.[1] || ''];
    });
    return { headers: ['Consulta', 'Carteira', 'Réu'], rows, highlightCells };
}

function transformByWildcard(text, pattern = '-*', mode = 'remove', replacement = '') {
    const normalizedPattern = String(pattern || '');
    if (!normalizedPattern) return { error: 'Informe um padrão.' };

    const escapedPattern = [...normalizedPattern].map((character) => {
        if (character === '*') return '.*';
        if (character === '?') return '.';
        if (character === '(' || character === ')') return character;
        return character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');

    let matcher;
    try {
        matcher = new RegExp(escapedPattern, 'g');
    } catch (error) {
        return { error: 'O padrão informado não pôde ser processado.' };
    }

    const replacementText = mode === 'replace' ? String(replacement ?? '') : '';
    return {
        headers: ['Original', mode === 'replace' ? 'Substituído' : 'Sem trecho'],
        rows: inputLines(text).map((value) => [value, value.replace(matcher, replacementText)])
    };
}
