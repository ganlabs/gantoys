import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carregarToy } from '../../testkit/index.js';

async function abrir(t) {
    const pagina = await carregarToy('gancontratacoes');
    t.after(() => pagina.fechar());
    return pagina;
}

function processar(pagina, texto) {
    pagina.digitar('#toolInput', texto);
    pagina.clicar('#runButton');
}

function cabecalhos(pagina) {
    return pagina.textos('table.results-table thead th');
}

function linhas(pagina) {
    return pagina.todos('table.results-table tbody tr')
        .map((tr) => Array.from(tr.children).map((td) => td.textContent));
}

function espionarBlobs(pagina) {
    const blobs = [];
    const original = pagina.janela.URL.createObjectURL.bind(pagina.janela.URL);
    pagina.janela.URL.createObjectURL = (blob) => { blobs.push(blob); return original(blob); };
    return blobs;
}

async function textoDoCsv(pagina) {
    const blobs = espionarBlobs(pagina);
    pagina.clicar('#csvButton');
    assert.equal(pagina.registro.downloads.length, 1);
    assert.match(pagina.registro.downloads[0].nome, /^contratacoes_\d{2}-\d{2}-\d{4}_\d{2}-\d{2}\.csv$/);
    const bytes = new Uint8Array(await blobs[0].arrayBuffer());
    assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
    return new TextDecoder().decode(bytes.slice(3));
}

test('Contratações — a tela nasce vazia, sem campos opcionais e com os botões de saída desligados', async (t) => {
    const pagina = await abrir(t);

    assert.equal(pagina.documento.title, 'Contratações (tabela)');
    assert.equal(pagina.texto('h1'), 'Contratações (tabela)');
    assert.equal(pagina.texto('.brand p'), 'Transforme uma tabela copiada do e-mail em uma lista padronizada de contratações.');
    assert.equal(pagina.texto('#inputHint'), 'Cole a tabela copiada do e-mail. Aceita TSV, CSV e colunas separadas por ponto e vírgula.');
    assert.equal(pagina.seletor('#toolInput').value, '');
    assert.equal(pagina.seletor('#toolInput').placeholder, 'Cole a tabela aqui...');
    assert.equal(pagina.texto('.hint'), 'Se preenchido, o nome do réu substitui o valor da tabela. Linhas de outros executores são descartadas.');
    assert.equal(pagina.seletor('#reuPadrao').value, '');
    assert.equal(pagina.seletor('#reuPadrao').placeholder, 'Ex.: Águas do Rio');
    assert.equal(pagina.existe('#pastaPadrao'), false);
    assert.equal(pagina.texto('#runButton'), 'Processar');
    assert.equal(pagina.texto('#clearInputButton'), 'Limpar entrada');
    assert.equal(pagina.texto('#clearButton'), 'Limpar');
    assert.equal(pagina.texto('#copyButton'), 'Copiar TSV');
    assert.equal(pagina.texto('#csvButton'), 'Baixar CSV');
    assert.equal(pagina.seletor('#copyButton').disabled, true);
    assert.equal(pagina.seletor('#csvButton').disabled, true);

    assert.equal(pagina.seletor('#resultsSection').classList.contains('hidden'), true);
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), true);
    assert.equal(pagina.seletor('#warningMessage').classList.contains('hidden'), true);
    assert.equal(pagina.texto('#resultSummary'), '');
    assert.equal(pagina.html('#results'), '');
});

test('Contratações — TSV com as quatro colunas gera tabela, TSV sem cabeçalho e CSV com cabeçalho', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Núm. Processo\tPasta Cliente\tParte Ré\tContratação',
        '00044695120268050103\t45678\tJoão da Silva\t2026-03-01',
        '0001234-56.2026.8.00.0000\t0099\tEmpresa X\t01/03/26'
    ].join('\n'));

    assert.equal(pagina.seletor('#resultsSection').classList.contains('hidden'), false);
    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.equal(pagina.seletor('#warningMessage').classList.contains('hidden'), true);
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), true);
    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'João da Silva', '01/03/2026'],
        ['0001234-56.2026.8.00.0000', '0099', 'Empresa X', '01/03/2026']
    ]);
    assert.equal(pagina.seletor('#copyButton').disabled, false);
    assert.equal(pagina.seletor('#csvButton').disabled, false);

    pagina.clicar('#copyButton');
    await pagina.aguardar(() => pagina.registro.clipboard.escritas.length === 1, { descricao: 'cópia TSV' });
    assert.deepEqual(pagina.registro.clipboard.escritas, [
        '0004469-51.2026.8.05.0103\t45678\tJoão da Silva\t01/03/2026\n'
        + '0001234-56.2026.8.00.0000\t0099\tEmpresa X\t01/03/2026'
    ]);
    assert.equal(pagina.texto('#copyButton'), 'Copiado');

    assert.equal(
        await textoDoCsv(pagina),
        'Núm. Processo;Pasta Cliente;Réu;Data da Contratação\n'
        + '0004469-51.2026.8.05.0103;45678;João da Silva;01/03/2026\n'
        + '0001234-56.2026.8.00.0000;0099;Empresa X;01/03/2026'
    );
});

test('Contratações — ponto e vírgula com campos entre aspas e aspas escapadas', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Nº Processo;Núm. Cli;Parte Ré;Data da Contratação',
        '\'00044695120268050103;"12;34";"Silva; Souza";31/12/2025',
        '00044695120268050104;999;"Cliente ""A""; B";01/01/2026'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '12;34', 'Silva; Souza', '31/12/2025'],
        ['0004469-51.2026.8.05.0104', '999', 'Cliente "A"; B', '01/01/2026']
    ]);
    assert.equal(
        await textoDoCsv(pagina),
        'Núm. Processo;Pasta Cliente;Réu;Data da Contratação\n'
        + '0004469-51.2026.8.05.0103;"12;34";"Silva; Souza";31/12/2025\n'
        + '0004469-51.2026.8.05.0104;999;"Cliente ""A""; B";01/01/2026'
    );
});

test('Contratações — CSV com vírgula, cabeçalho decorado e acentos preservados', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Número do Processo (CNJ),Pasta do Cliente,Réu,Data Contratacao',
        '"0004469-51.2026.8.05.0103","45678","José Ávila","2025-12-31"'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'José Ávila', '31/12/2025']
    ]);
});

test('Contratações — barra vertical e colunas alinhadas por dois espaços no mesmo texto', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Processo|Pasta Cliente|Réu|Contratação',
        '00044695120268050103|45678|Maria|31/12/2025',
        'Num. Processo  Pasta Cliente  Parte Ré  Contratação',
        '00044695120268050104  45679  Ana  01/01/2026'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Maria', '31/12/2025'],
        ['0004469-51.2026.8.05.0104', '45679', 'Ana', '01/01/2026']
    ]);
});

test('Contratações — tabela Águas do Rio usa o nome do réu informado e mantém a coluna adicional', async (t) => {
    const pagina = await abrir(t);
    pagina.digitar('#reuPadrao', 'Águas do Rio');

    processar(pagina, [
        'Bom dia!',
        'Segue Águas do Rio para cadastro.',
        '',
        'Data de Cadastro\tPasta\tNúmero atual do processo\tCausa Raiz Unificada\tExecutor',
        '01/12/2026\t326010\t0803951-83.2026.8.19.0058\tNegativação indevida - Sem aviso prévio\tFERNANDO HENRIQUE',
        '01/12/2026\t326035\t0805051-56.2026.8.19.0029\tFalha na prestação do serviço - Desbastecimento\tFERNANDO HENRIQUE',
        '01/12/2026\t326163\t0805095-15.2026.8.19.0029\tNegativação indevida - Débito maior 90 dias\tJOÃO',
        '01/12/2026\t326172\t0810526-98.2026.8.19.0010\tSegredo de Justiça\tTHAYNA'
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.equal(pagina.texto('#warningMessage'), '2 linhas ignoradas por outro executor.');
    assert.equal(pagina.seletor('#warningMessage').classList.contains('hidden'), false);
    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'Causa Raiz Unificada'
    ]);
    assert.deepEqual(linhas(pagina), [
        ['0803951-83.2026.8.19.0058', '326010', 'Águas do Rio', '01/12/2026', 'Negativação indevida - Sem aviso prévio'],
        ['0805051-56.2026.8.19.0029', '326035', 'Águas do Rio', '01/12/2026', 'Falha na prestação do serviço - Desbastecimento']
    ]);
});

test('Contratações — assunto não preenche pasta: sem a coluna, o processo repete na pasta cliente', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'ENC: PROCESSO - 0814150-04.2026.8.19.0206 - INGRID CORREA DA SILVA - 5365752 - FAB - 1 JEFC SANTA CRUZ',
        '',
        'DATA ENTRADA\tPROCESSO\tCARTEIRA\tCLIENTE(segmento)\tEXECUTORES',
        '02/12/2026\t0814150-04.2026.8.19.0206\tSANEAMENTO\tFAB\tFERNANDO HENRIQUE'
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '1 linha na tabela.');
    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'CARTEIRA'
    ]);
    assert.deepEqual(linhas(pagina), [
        ['0814150-04.2026.8.19.0206', '0814150-04.2026.8.19.0206', 'FAB', '02/12/2026', 'SANEAMENTO']
    ]);
    assert.equal(
        await textoDoCsv(pagina),
        'Núm. Processo;Pasta Cliente;Réu;Data da Contratação;CARTEIRA\n'
        + '0814150-04.2026.8.19.0206;0814150-04.2026.8.19.0206;FAB;02/12/2026;SANEAMENTO'
    );
});

test('Contratações — linha sem cabeçalho usa o CNJ, a data e o executor', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Bom dia!',
        'Segue Bradesco para cadastro.',
        '',
        '02/12/2026\t2600948960\t5001377-55.2026.8.08.0051\tAGUARDANDO TIPIFICACAO CONECTAJUR\t4785 - GES.PROC.JUD.TERCEIR\tAGUARDANDO TIPIFICACAO CONECTAJUR\tBRADESCO\tFERNANDO HENRIQUE'
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '1 linha na tabela.');
    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['5001377-55.2026.8.08.0051', '2600948960', 'BRADESCO', '02/12/2026']
    ]);
});

test('Contratações — linha sem cabeçalho ignora SEM ADVOGADO e usa o cliente anterior', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        '02/12/2026\t02.02.033.0005350745/26\t1071704-65.2026.8.11.0001\t \tSANTANDER\tSantander - Santander - Indenizatória\tSEM ADVOGADO\tFERNANDO HENRIQUE\tEMPRÉSTIMOS PJ\tProduto/serviço não solicitado'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        [
            '1071704-65.2026.8.11.0001',
            '02.02.033.0005350745/26',
            'Santander - Santander - Indenizatória',
            '02/12/2026'
        ]
    ]);
});

test('Contratações — tabela Santander filtra o executor e acrescenta as colunas adicionais na ordem da entrada', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'DATA ENTRADA\tPASTA CLIENTE\tPROCESSO\tDATA AUDIENCIA\tCARTEIRA\tCLIENTE(segmento)\tADV RESPONSÁVEL\tEXECUTOR\tObjeto Padrão\tAssunto',
        '01/12/2026\t02.02.033.0005534726/26\t0370451-88.2026.8.04.1000\t01/12/2026\tSANTANDER\tSantander - Santander - Agressores\t\tJOÃO\tCheque Especial\tProduto/Serviço Não Solicitado',
        '01/12/2026\t02.02.033.000567708/26\t0372512-56.2026.8.18.0100\t01/12/2026\tOLE\tSantander - Santander - Agressores\t\tFERNANDO HENRIQUE\tCrédito Consignado\tProduto/serviço não solicitado',
        '01/12/2026\t02.02.033.000566657/26\t0805604-58.2026.8.18.0028\t01/12/2026\tOLE\tSantander - Santander - Agressores\tCAMILA\tFERNANDO HENRIQUE\tCrédito Consignado\tProduto/serviço não solicitado'
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.equal(pagina.texto('#warningMessage'), '1 linha ignorada por outro executor.');
    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'DATA AUDIENCIA',
        'CARTEIRA',
        'ADV RESPONSÁVEL',
        'Objeto Padrão',
        'Assunto'
    ]);
    assert.deepEqual(linhas(pagina), [
        [
            '0372512-56.2026.8.18.0100',
            '02.02.033.000567708/26',
            'Santander - Santander - Agressores',
            '01/12/2026',
            '01/12/2026',
            'OLE',
            '',
            'Crédito Consignado',
            'Produto/serviço não solicitado'
        ],
        [
            '0805604-58.2026.8.18.0028',
            '02.02.033.000566657/26',
            'Santander - Santander - Agressores',
            '01/12/2026',
            '01/12/2026',
            'OLE',
            'CAMILA',
            'Crédito Consignado',
            'Produto/serviço não solicitado'
        ]
    ]);

    pagina.clicar('#copyButton');
    await pagina.aguardar(() => pagina.registro.clipboard.escritas.length === 1, { descricao: 'cópia TSV' });
    assert.equal(
        pagina.registro.clipboard.escritas[0],
        '0372512-56.2026.8.18.0100\t02.02.033.000567708/26\tSantander - Santander - Agressores\t01/12/2026\n'
        + '0805604-58.2026.8.18.0028\t02.02.033.000566657/26\tSantander - Santander - Agressores\t01/12/2026'
    );

    assert.equal(
        await textoDoCsv(pagina),
        'Núm. Processo;Pasta Cliente;Réu;Data da Contratação;DATA AUDIENCIA;CARTEIRA;ADV RESPONSÁVEL;Objeto Padrão;Assunto\n'
        + '0372512-56.2026.8.18.0100;02.02.033.000567708/26;Santander - Santander - Agressores;01/12/2026;01/12/2026;OLE;;Crédito Consignado;Produto/serviço não solicitado\n'
        + '0805604-58.2026.8.18.0028;02.02.033.000566657/26;Santander - Santander - Agressores;01/12/2026;01/12/2026;OLE;CAMILA;Crédito Consignado;Produto/serviço não solicitado'
    );
});

test('Contratações — SEM ADVOGADO não entra em Réu e vai para ADV RESPONSÁVEL', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'DATA ENTRADA\tPASTA CLIENTE\tPROCESSO\tDATA AUDIENCIA\tCARTEIRA\tCLIENTE(segmento)\tADV RESPONSÁVEL\tEXECUTOR\tObjeto Padrão\tAssunto',
        '02/12/2026\t0801694.001\t0801694-77.2026.8.10.0010\t02/12/2026\tSANTANDER\tSEM ADVOGADO\t\tFERNANDO HENRIQUE\tObjeto 1\tAssunto 1',
        '02/12/2026\t1071704.001\t1071704-65.2026.8.11.0001\t02/12/2026\tSANTANDER\tSantander - Santander - Indenizatória\tSEM ADVOGADO\tFERNANDO HENRIQUE\tObjeto 2\tAssunto 2'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'DATA AUDIENCIA',
        'CARTEIRA',
        'ADV RESPONSÁVEL',
        'Objeto Padrão',
        'Assunto'
    ]);
    assert.deepEqual(linhas(pagina), [
        [
            '0801694-77.2026.8.10.0010',
            '0801694.001',
            '',
            '02/12/2026',
            '02/12/2026',
            'SANTANDER',
            'SEM ADVOGADO',
            'Objeto 1',
            'Assunto 1'
        ],
        [
            '1071704-65.2026.8.11.0001',
            '1071704.001',
            'Santander - Santander - Indenizatória',
            '02/12/2026',
            '02/12/2026',
            'SANTANDER',
            'SEM ADVOGADO',
            'Objeto 2',
            'Assunto 2'
        ]
    ]);

    pagina.clicar('#copyButton');
    await pagina.aguardar(() => pagina.registro.clipboard.escritas.length === 1, { descricao: 'cópia TSV' });
    assert.equal(
        pagina.registro.clipboard.escritas[0],
        '0801694-77.2026.8.10.0010\t0801694.001\t\t02/12/2026\n'
        + '1071704-65.2026.8.11.0001\t1071704.001\tSantander - Santander - Indenizatória\t02/12/2026'
    );
});

test('Contratações — datas em vários formatos viram dd/mm/aaaa e as inválidas ficam como vieram', async (t) => {
    const pagina = await abrir(t);

    const datas = [
        '2026-03-01',
        '01.03.2026',
        '01-03-2026',
        '01/03/26',
        '01/03/99',
        '46023',
        '2026-03-01 10:30:00',
        '01/03/2026 10:30',
        '31/02/2026',
        '2026-13-01',
        'sem data',
        '',
        '01/03/1800',
        '99999'
    ];
    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tContratação',
        ...datas.map((data, indice) => `0004469512026805${String(indice + 100).padStart(4, '0')}\t${indice + 1}\tCliente ${indice + 1}\t${data}`)
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '14 linhas na tabela.');
    assert.deepEqual(linhas(pagina).map((linha) => linha[3]), [
        '01/03/2026',
        '01/03/2026',
        '01/03/2026',
        '01/03/2026',
        '01/03/1999',
        '01/01/2026',
        '01/03/2026',
        '01/03/2026',
        '31/02/2026',
        '2026-13-01',
        'sem data',
        '',
        '01/03/1800',
        '99999'
    ]);
    assert.equal(pagina.texto('#warningMessage'), '1 linha sem data.');
});

test('Contratações — sem coluna de pasta o processo repete na pasta e sem réu a coluna fica vazia', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Núm. Processo\tData Entrada\tExecutor',
        '00044695120268050103\t01/12/2026\tFERNANDO HENRIQUE'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '0004469-51.2026.8.05.0103', '', '01/12/2026']
    ]);
    assert.equal(pagina.texto('#warningMessage'), '1 linha sem Réu.');

    pagina.clicar('#clearButton');
    processar(pagina, [
        'Núm. Processo\tCARTEIRA\tData Entrada\tExecutor',
        '00044695120268050104\tBRADESCO\t02/12/2026\tFERNANDO HENRIQUE'
    ].join('\n'));

    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0104', '0004469-51.2026.8.05.0104', 'BRADESCO', '02/12/2026']
    ]);
    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
});

test('Contratações — nome do réu preenche a coluna e substitui o réu da tabela', async (t) => {
    const pagina = await abrir(t);

    pagina.digitar('#reuPadrao', 'Prolagos');
    processar(pagina, [
        'Núm. Processo\tCARTEIRA\tData Entrada\tExecutor',
        '00044695120268050103\tBRADESCO\t01/12/2026\tFERNANDO HENRIQUE'
    ].join('\n'));
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '0004469-51.2026.8.05.0103', 'Prolagos', '01/12/2026']
    ]);

    pagina.clicar('#clearButton');
    processar(pagina, [
        'Núm. Processo\tCARTEIRA\tData Entrada\tExecutor',
        '00044695120268050104\tBRADESCO\t02/12/2026\tFERNANDO HENRIQUE'
    ].join('\n'));
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0104', '0004469-51.2026.8.05.0104', 'BRADESCO', '02/12/2026']
    ]);
});

test('Contratações — Limpar entrada apaga só o texto; Limpar apaga tudo', async (t) => {
    const pagina = await abrir(t);

    pagina.digitar('#reuPadrao', 'Cliente');
    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData',
        '00044695120268050103\t45678\tTabela\t01/12/2026'
    ].join('\n'));
    assert.equal(pagina.texto('#resultSummary'), '1 linha na tabela.');
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026']
    ]);

    pagina.clicar('#clearInputButton');

    assert.equal(pagina.seletor('#toolInput').value, '');
    assert.equal(pagina.seletor('#reuPadrao').value, 'Cliente');
    assert.equal(pagina.seletor('#resultsSection').classList.contains('hidden'), false);
    assert.equal(pagina.texto('#resultSummary'), '1 linha na tabela.');
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026']
    ]);
    assert.equal(pagina.documento.activeElement, pagina.seletor('#toolInput'));

    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData',
        '00044695120268050104\t99999\tOutro\t02/12/2026'
    ].join('\n'));
    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026'],
        ['0004469-51.2026.8.05.0104', '99999', 'Cliente', '02/12/2026']
    ]);

    pagina.clicar('#clearButton');

    assert.equal(pagina.seletor('#toolInput').value, '');
    assert.equal(pagina.seletor('#reuPadrao').value, '');
    assert.equal(pagina.seletor('#resultsSection').classList.contains('hidden'), true);
    assert.equal(pagina.texto('#resultSummary'), '');
    assert.deepEqual(linhas(pagina), []);
});

test('Contratações — duas tabelas no mesmo texto trocam colunas, delimitador e cliente', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Segue Bradesco para cadastro.',
        '',
        'PASTA CLIENTE\tPROCESSO\tCARTEIRA\tDATA ENTRADA\tEXECUTORES',
        '167261.0-5\t5019538-79.2026.8.08.0030\tBRADESCO\t02/12/2026\tFERNANDO HENRIQUE',
        '',
        'Segue Águas do Rio para cadastro.',
        '',
        'Número atual do processo;Pasta;Data de Cadastro;Causa Raiz Unificada;Executor',
        '0803951-83.2026.8.19.0058;326010;01/12/2026;Negativação indevida;FERNANDO HENRIQUE'
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.equal(pagina.texto('#warningMessage'), '1 linha sem Réu.');
    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'Causa Raiz Unificada'
    ]);
    assert.deepEqual(linhas(pagina), [
        ['5019538-79.2026.8.08.0030', '167261.0-5', 'BRADESCO', '02/12/2026', ''],
        ['0803951-83.2026.8.19.0058', '326010', '', '01/12/2026', 'Negativação indevida']
    ]);
});

test('Contratações — coluna adicional vazia em todas as linhas não entra na saída', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData\tObservação',
        '00044695120268050103\t45678\tCliente\t01/12/2026\t'
    ].join('\n'));

    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026']
    ]);
});

test('Contratações — entrada vazia processa zero linhas e não copia nem baixa', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, '   \n\t\n');

    assert.equal(pagina.texto('#resultSummary'), '0 linhas na tabela.');
    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação']);
    assert.deepEqual(linhas(pagina), []);
    assert.equal(pagina.seletor('#copyButton').disabled, true);
    assert.equal(pagina.seletor('#csvButton').disabled, true);
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), true);
    assert.equal(pagina.seletor('#warningMessage').classList.contains('hidden'), true);

    pagina.clicar('#copyButton');
    pagina.clicar('#csvButton');
    await pagina.tick(20);
    assert.deepEqual(pagina.registro.clipboard.escritas, []);
    assert.deepEqual(pagina.registro.downloads, []);
});

test('Contratações — texto sem tabela mostra erro e uma linha sem cabeçalho de outro executor é ignorada', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, 'Bom dia!\nSegue o relatório.');
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), false);
    assert.match(pagina.texto('#errorMessage'), /Não foi possível reconhecer a tabela/);
    assert.equal(pagina.texto('#resultSummary'), '');
    assert.equal(pagina.html('#results'), '');
    assert.equal(pagina.seletor('#copyButton').disabled, true);
    assert.equal(pagina.seletor('#csvButton').disabled, true);

    processar(pagina, '02/12/2026\t2600948960\t5001377-55.2026.8.08.0051\tBRADESCO\tJOÃO');
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), true);
    assert.equal(pagina.texto('#resultSummary'), '0 linhas na tabela.');
    assert.equal(pagina.texto('#warningMessage'), '1 linha ignorada por outro executor.');
    assert.deepEqual(linhas(pagina), []);
});

test('Contratações — processar de novo concatena linhas e novas colunas, e Limpar apaga tudo', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData',
        '00044695120268050103\t45678\tCliente\t01/12/2026'
    ].join('\n'));
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026']
    ]);
    assert.equal(pagina.texto('#resultSummary'), '1 linha na tabela.');

    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData\tCausa\tExecutor',
        '00044695120268050104\t99999\tOutro\t02/12/2026\tExtra\tFERNANDO HENRIQUE',
        '00044695120268050105\t88888\tTerceiro\t03/12/2026\tOutra\tJOÃO'
    ].join('\n'));
    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'Causa'
    ]);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026', ''],
        ['0004469-51.2026.8.05.0104', '99999', 'Outro', '02/12/2026', 'Extra']
    ]);
    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.equal(pagina.texto('#warningMessage'), '1 linha ignorada por outro executor.');
    assert.equal(pagina.seletor('#copyButton').disabled, false);
    assert.equal(pagina.seletor('#csvButton').disabled, false);

    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData',
        '00044695120268050106\t77777\tQuarto\t04/12/2026'
    ].join('\n'));
    assert.deepEqual(cabecalhos(pagina), [
        'Núm. Processo',
        'Pasta Cliente',
        'Réu',
        'Data da Contratação',
        'Causa'
    ]);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026', ''],
        ['0004469-51.2026.8.05.0104', '99999', 'Outro', '02/12/2026', 'Extra'],
        ['0004469-51.2026.8.05.0106', '77777', 'Quarto', '04/12/2026', '']
    ]);
    assert.equal(pagina.texto('#resultSummary'), '3 linhas na tabela.');
    assert.equal(pagina.texto('#warningMessage'), '1 linha ignorada por outro executor.');

    processar(pagina, 'Bom dia!\nSegue o relatório.');
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), false);
    assert.match(pagina.texto('#errorMessage'), /Não foi possível reconhecer a tabela/);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026', ''],
        ['0004469-51.2026.8.05.0104', '99999', 'Outro', '02/12/2026', 'Extra'],
        ['0004469-51.2026.8.05.0106', '77777', 'Quarto', '04/12/2026', '']
    ]);
    assert.equal(pagina.texto('#resultSummary'), '3 linhas na tabela.');
    assert.equal(pagina.seletor('#copyButton').disabled, false);

    pagina.clicar('#clearButton');

    assert.equal(pagina.seletor('#toolInput').value, '');
    assert.equal(pagina.seletor('#resultsSection').classList.contains('hidden'), true);
    assert.equal(pagina.seletor('#errorMessage').classList.contains('hidden'), true);
    assert.equal(pagina.texto('#errorMessage'), '');
    assert.equal(pagina.seletor('#warningMessage').classList.contains('hidden'), true);
    assert.equal(pagina.texto('#warningMessage'), '');
    assert.equal(pagina.texto('#resultSummary'), '');
    assert.equal(pagina.html('#results'), '');
    assert.equal(pagina.texto('#copyButton'), 'Copiar TSV');
    assert.equal(pagina.seletor('#copyButton').disabled, true);
    assert.equal(pagina.seletor('#csvButton').disabled, true);
    assert.equal(pagina.documento.activeElement, pagina.seletor('#toolInput'));
});

test('Contratações — cópia usa o fallback quando a área de transferência falha', async (t) => {
    const pagina = await abrir(t);
    const setTimeoutOriginal = pagina.janela.setTimeout;
    pagina.janela.setTimeout = (fn, ms = 0, ...resto) => setTimeoutOriginal(fn, Math.min(ms, 20), ...resto);

    processar(pagina, [
        'Processo\tPasta Cliente\tRéu\tData',
        '00044695120268050103\t45678\tCliente\t01/12/2026'
    ].join('\n'));
    pagina.registro.clipboard.falha = 'permissão negada';

    pagina.clicar('#copyButton');
    await pagina.aguardar(() => pagina.registro.execCommand.length === 1, { descricao: 'cópia pelo fallback' });
    assert.deepEqual(pagina.registro.execCommand, [
        '0004469-51.2026.8.05.0103\t45678\tCliente\t01/12/2026'
    ]);
    assert.equal(pagina.texto('#copyButton'), 'Copiado');

    await pagina.tick(40);
    assert.equal(pagina.texto('#copyButton'), 'Copiar TSV');
});

test('Contratações — cabeçalhos extras vazios, duplicados e repetidos são tratados', async (t) => {
    const pagina = await abrir(t);

    processar(pagina, [
        'Processo\tPasta Cliente\tParte Ré\tData\t\t\t---\tRéu\tObservação\tObservação',
        '00044695120268050103\t45678\tCliente\t01/12/2026\t\t\t\tOutro\tnota um\tnota dois',
        '12345\t999\tOutro\t02/12/2026',
        'Total\t\t\t'
    ].join('\n'));

    assert.equal(pagina.texto('#resultSummary'), '2 linhas na tabela.');
    assert.deepEqual(cabecalhos(pagina), ['Núm. Processo', 'Pasta Cliente', 'Réu', 'Data da Contratação', 'Observação']);
    assert.deepEqual(linhas(pagina), [
        ['0004469-51.2026.8.05.0103', '45678', 'Cliente', '01/12/2026', 'nota um'],
        ['12345', '999', 'Outro', '02/12/2026', '']
    ]);
});

test('Contratações — funções internas tratam valores nulos e linhas incompletas', async (t) => {
    const pagina = await abrir(t);

    const dados = JSON.parse(pagina.script(`(() => {
        const bloco = { delimitador: '\\t', mapa: { processo: 0, pasta: 1, reu: 2, data: 3, executor: -1 }, extras: [] };
        const extrasConhecidos = new Map();
        const cabecalhoExtra = {
            originais: ['Processo', 'Pasta Cliente', 'Réu', 'Data', 'Executor', null, '', '---', 'Observação', 'Observação', 'Data da Contratação'],
            mapa: { processo: 0, pasta: 1, reu: 2, data: 3, executor: 4 }
        };
        return JSON.stringify({
            textoNulo: normalizarTexto(null),
            dataInteiro: dataFormatada('x', '1', '2026'),
            dataNula: dataNormalizada(null),
            dataTextoNulo: normalizarData(null),
            processoNulo: normalizarProcesso(null),
            processoCinco: normalizarProcesso('12345'),
            pastaNula: normalizarPasta(null),
            reuNulo: normalizarReu(null),
            linhasNulas: prepararLinhas(null),
            statusNulo: pareceStatus(null),
            valorFora: valorNaColuna([], -1),
            campoNulo: campoCsv(null),
            automaticaCurta: dividirLinhaAutomatica('uma linha'),
            automaticaOk: dividirLinhaAutomatica('a\\tb\\tc').campos.length,
            semProcesso: processarLinhaSemCabecalho('01/12/2026\\t12345\\tBRADESCO\\tFERNANDO HENRIQUE'),
            semData: processarLinhaSemCabecalho('2600948960\\t5001377-55.2026.8.08.0052\\tBRADESCO\\tFERNANDO HENRIQUE'),
            outroExecutor: processarLinhaSemCabecalho('02/12/2026\\t2600948961\\t5001377-55.2026.8.08.0053\\tBRADESCO\\tJOÃO'),
            semPasta: processarLinhaSemCabecalho('01/12/2026\\t5001377-55.2026.8.08.0054\\tBRADESCO\\tFERNANDO HENRIQUE'),
            semReu: processarLinhaSemCabecalho('01/12/2026\\t5001377-55.2026.8.08.0055\\tFERNANDO HENRIQUE'),
            pastaAntesDoExecutor: processarLinhaSemCabecalho('01/12/2026\\t2600948962\\t5001377-55.2026.8.08.0056\\tFERNANDO HENRIQUE'),
            statusNoReu: processarLinhaSemCabecalho('01/12/2026\\t2600948963\\t5001377-55.2026.8.08.0057\\tBRADESCO\\tAGUARDANDO 123\\tFERNANDO HENRIQUE'),
            dataECnjNoReu: processarLinhaSemCabecalho('01/12/2026\\t2600948964\\t5001377-55.2026.8.08.0058\\tBRADESCO\\t01/12/2026\\t5001377-55.2026.8.08.0099\\tFERNANDO HENRIQUE'),
            extraCabecalho: extrasDoCabecalho(cabecalhoExtra, extrasConhecidos),
            titulosExtras: [...extrasConhecidos.values()],
            linhaTotal: processarLinhaComCabecalho('Total\\t\\t\\t', bloco),
            analisePadrao: analisarEntrada('Processo\\tPasta Cliente\\tRéu\\tData\\n00044695120268050103\\t45678\\tCliente\\t01/12/2026')
        });
    })()`));

    assert.equal(dados.textoNulo, '');
    assert.equal(dados.dataInteiro, null);
    assert.equal(dados.dataNula, null);
    assert.equal(dados.dataTextoNulo, '');
    assert.equal(dados.processoNulo, '');
    assert.equal(dados.processoCinco, '12345');
    assert.equal(dados.pastaNula, '');
    assert.equal(dados.reuNulo, '');
    assert.deepEqual(dados.linhasNulas, []);
    assert.equal(dados.statusNulo, false);
    assert.equal(dados.valorFora, '');
    assert.equal(dados.campoNulo, '');
    assert.equal(dados.automaticaCurta, null);
    assert.equal(dados.automaticaOk, 3);
    assert.equal(dados.semProcesso, null);
    assert.equal(dados.semData, null);
    assert.deepEqual(dados.outroExecutor, { ignorada: true });
    assert.deepEqual(dados.semPasta.registro.base, ['5001377-55.2026.8.08.0054', '5001377-55.2026.8.08.0054', 'BRADESCO', '01/12/2026']);
    assert.deepEqual(dados.semReu.registro.base, ['5001377-55.2026.8.08.0055', '5001377-55.2026.8.08.0055', '', '01/12/2026']);
    assert.deepEqual(dados.pastaAntesDoExecutor.registro.base, ['5001377-55.2026.8.08.0056', '2600948962', '', '01/12/2026']);
    assert.deepEqual(dados.statusNoReu.registro.base, ['5001377-55.2026.8.08.0057', '2600948963', 'BRADESCO', '01/12/2026']);
    assert.deepEqual(dados.dataECnjNoReu.registro.base, ['5001377-55.2026.8.08.0058', '2600948964', 'BRADESCO', '01/12/2026']);
    assert.deepEqual(dados.extraCabecalho.map((extra) => extra.chave), ['OBSERVACAO', 'OBSERVACAO']);
    assert.deepEqual(dados.titulosExtras, [{ chave: 'OBSERVACAO', titulo: 'Observação' }]);
    assert.equal(dados.linhaTotal, null);
    assert.equal(dados.analisePadrao.rows.length, 1);
    assert.equal(pagina.script('nomeCsv(new Date(2026, 11, 2, 17, 34))'), 'contratacoes_02-12-2026_17-34.csv');

    await pagina.script('copiarResultado()');
    pagina.script('baixarCsv()');
    assert.deepEqual(pagina.registro.clipboard.escritas, []);
    assert.deepEqual(pagina.registro.downloads, []);
});
