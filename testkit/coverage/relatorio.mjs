/**
 * Relatório de cobertura do harness jsdom.
 *
 * O `testkit/coverage.js` grava um parcial por processo de teste. Este módulo
 * junta os parciais, agrupa os arquivos por toy/app/shared e aplica o limite de
 * 90% por grupo e no geral. `run.mjs` usa as funções de execução; `detalhe.mjs`
 * usa as funções de leitura; `test/preambulo.test.js` usa `toysDoProjeto`.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pacoteCobertura from 'istanbul-lib-coverage';

const { createCoverageMap } = pacoteCobertura;

export const RAIZ = path.resolve(import.meta.dirname, '..', '..');
export const LIMITE = 90;
export const DIR_TOYS = path.join(RAIZ, 'toys');
export const DIR_TESTES = path.join(RAIZ, 'test');

const METRICAS = ['lines', 'branches', 'functions', 'statements'];

/** Slugs de todos os toys com `index.html`, exceto a pasta compartilhada. */
export function toysDoProjeto() {
    return readdirSync(DIR_TOYS, { withFileTypes: true })
        .filter((entrada) => entrada.isDirectory() && entrada.name !== 'shared')
        .filter((entrada) => existsSync(path.join(DIR_TOYS, entrada.name, 'index.html')))
        .map((entrada) => entrada.name)
        .sort();
}

/** Grupo de um arquivo de cobertura: app, shared ou o slug do toy. */
export function grupoDoArquivo(chave) {
    const caminho = String(chave).replace(/\\/g, '/');
    if (caminho === 'app.js' || caminho === 'styles.css' || caminho.startsWith('index.html#')) return 'app';
    const toy = /^toys\/([^/]+)\//.exec(caminho);
    if (!toy) return null;
    return toy[1] === 'shared' ? 'shared' : toy[1];
}

export function gruposDaCobertura(mapa) {
    const grupos = new Set();
    for (const chave of mapa.files()) {
        const grupo = grupoDoArquivo(chave);
        if (grupo) grupos.add(grupo);
    }
    return [...grupos].sort();
}

function resumoDoArquivo(arquivo) {
    const resumo = arquivo.toSummary();
    return Object.fromEntries(METRICAS.map((metrica) => [metrica, resumo[metrica]]));
}

function somar(destino, origem) {
    for (const metrica of METRICAS) {
        destino[metrica].covered += origem[metrica].covered;
        destino[metrica].total += origem[metrica].total;
    }
}

function fecharPercentuais(resumo) {
    for (const metrica of METRICAS) {
        resumo[metrica].pct = resumo[metrica].total
            ? (resumo[metrica].covered / resumo[metrica].total) * 100
            : 100;
    }
    return resumo;
}

export function resumirGrupo(mapa, grupo) {
    const total = Object.fromEntries(METRICAS.map((metrica) => [metrica, {
        covered: 0,
        total: 0,
        skipped: 0,
        pct: 100
    }]));
    for (const chave of mapa.files()) {
        if (grupoDoArquivo(chave) !== grupo) continue;
        somar(total, resumoDoArquivo(mapa.fileCoverageFor(chave)));
    }
    return fecharPercentuais(total);
}

export function resumirGeral(mapa) {
    const resumo = mapa.getCoverageSummary();
    return Object.fromEntries(METRICAS.map((metrica) => [metrica, resumo[metrica]]));
}

export function abaixoDoLimite(resumo, limite = LIMITE) {
    return METRICAS.some((metrica) => (resumo[metrica]?.pct ?? 0) < limite);
}

/** Lê e junta todos os parciais JSON de um diretório. */
export function lerParciais(diretorio) {
    const mapa = createCoverageMap({});
    const arquivos = [];
    if (!existsSync(diretorio)) return { mapa, arquivos };
    const nomes = readdirSync(diretorio).filter((nome) => nome.endsWith('.json')).sort();
    for (const nome of nomes) {
        const caminho = path.join(diretorio, nome);
        try {
            mapa.merge(JSON.parse(readFileSync(caminho, 'utf8')));
            arquivos.push(caminho);
        } catch (erro) {
            console.warn(`[cobertura] parcial ignorado: ${caminho} (${erro.message})`);
        }
    }
    return { mapa, arquivos };
}

/** Toys sem arquivo de teste próprio, na convenção `<slug>.test.js` ou `<slug>-*.test.js`. */
export function toysSemTeste() {
    const dirTestesToys = path.join(DIR_TESTES, 'toys');
    const testes = existsSync(dirTestesToys)
        ? readdirSync(dirTestesToys).filter((nome) => nome.endsWith('.test.js'))
        : [];
    const resultado = [];
    for (const slug of toysDoProjeto()) {
        if (slug === 'help') {
            if (!existsSync(path.join(DIR_TESTES, 'help.test.js'))) resultado.push(slug);
            continue;
        }
        if (!testes.some((nome) => nome === `${slug}.test.js` || nome.startsWith(`${slug}-`))) {
            resultado.push(slug);
        }
    }
    return resultado;
}
