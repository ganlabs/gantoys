#!/usr/bin/env node
/**
 * Executa a suíte Node + jsdom e consolida a cobertura.
 *
 * Cada processo de teste grava um parcial em `.coverage/run-<pid>/`. Este
 * runner limpa somente o diretório da execução atual, roda `node --test`,
 * junta os parciais, gera o relatório HTML/JSON em `coverage/` e aplica o
 * limite de 90% por grupo (app, cada toy, shared) e no geral.
 *
 * Uso:
 *   node testkit/coverage/run.mjs
 *   node testkit/coverage/run.mjs test/toys/gancontratos.test.js
 *
 * Para iterar um toy isolado sem falhar pelos outros toys:
 *   GANTOYS_COVERAGE_IGNORAR_FALTANDO=1 node testkit/coverage/run.mjs test/toys/gancontratos.test.js
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import libReport from 'istanbul-lib-report';
import reports from 'istanbul-reports';
import {
    LIMITE,
    RAIZ,
    abaixoDoLimite,
    gruposDaCobertura,
    lerParciais,
    resumirGeral,
    resumirGrupo,
    toysDoProjeto,
    toysSemTeste
} from './relatorio.mjs';

const LARGURA_GRUPO = 26;
const DIR_SAIDA = path.join(RAIZ, 'coverage');
const BASE_PARCIAL = process.env.GANTOYS_COVERAGE_DIR
    ? path.resolve(process.env.GANTOYS_COVERAGE_DIR)
    : path.join(RAIZ, '.coverage');
const DIR_RUN = path.join(BASE_PARCIAL, `run-${process.pid}`);

function percentual(metrica) {
    return `${Number(metrica?.pct ?? 0).toFixed(2)}%`;
}

function linhaDaTabela(nome, resumo, estado) {
    return `  ${nome.padEnd(LARGURA_GRUPO)}`
        + `${percentual(resumo.lines).padStart(8)}`
        + `${percentual(resumo.branches).padStart(9)}`
        + `${percentual(resumo.functions).padStart(9)}`
        + `${percentual(resumo.statements).padStart(9)}`
        + `  ${estado}`;
}

/** Grupos cobertos pelos arquivos de teste informados na linha de comando. */
function gruposDosAlvos(alvos) {
    const grupos = new Set();
    const slugs = toysDoProjeto();
    for (const alvo of alvos) {
        const absoluto = path.isAbsolute(alvo) ? path.relative(RAIZ, alvo) : alvo;
        const caminho = absoluto.replace(/\\/g, '/').replace(/^\.\//, '');
        if (caminho === 'test/app.test.js') {
            grupos.add('app');
            continue;
        }
        if (caminho === 'test/help.test.js') {
            grupos.add('help');
            continue;
        }
        if (caminho === 'test/shared.test.js' || caminho === 'test/shared-kit.test.js') {
            grupos.add('shared');
            continue;
        }
        const achado = /^test\/toys\/([^/]+)\.test\.js$/.exec(caminho);
        if (!achado) continue;
        const nome = achado[1];
        const slug = slugs.find((item) => nome === item || nome.startsWith(`${item}-`));
        if (slug) grupos.add(slug);
    }
    return grupos;
}

const argumentos = process.argv.slice(2);
const alvos = argumentos.length ? argumentos : ['test/'];
const alvosGrupos = argumentos.length ? gruposDosAlvos(argumentos) : null;
const parcial = alvosGrupos !== null;

rmSync(DIR_RUN, { recursive: true, force: true });
mkdirSync(DIR_RUN, { recursive: true });

const inicio = Date.now();
const resultado = spawnSync(process.execPath, ['--test', ...alvos], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: { ...process.env, GANTOYS_COVERAGE_DIR: DIR_RUN }
});
const duracao = (Date.now() - inicio) / 1000;
const codigoTestes = resultado.status ?? 1;

const { mapa, arquivos } = lerParciais(DIR_RUN);
if (!arquivos.length) {
    console.error('Nenhum parcial de cobertura foi gravado. Os testes rodaram?');
    process.exitCode = codigoTestes || 1;
} else {
    rmSync(DIR_SAIDA, { recursive: true, force: true });
    const contexto = libReport.createContext({ dir: DIR_SAIDA, coverageMap: mapa });
    reports.create('text-summary').execute(contexto);
    reports.create('json').execute(contexto);
    reports.create('html').execute(contexto);

    const grupos = gruposDaCobertura(mapa);
    const resumos = new Map(grupos.map((grupo) => [grupo, resumirGrupo(mapa, grupo)]));
    const geral = resumirGeral(mapa);
    const falhas = [];
    if (parcial) {
        for (const grupo of alvosGrupos) {
            if (!grupos.includes(grupo)) falhas.push(`${grupo} (sem cobertura)`);
            else if (abaixoDoLimite(resumos.get(grupo))) falhas.push(grupo);
        }
    } else {
        falhas.push(...grupos.filter((grupo) => abaixoDoLimite(resumos.get(grupo))));
        if (abaixoDoLimite(geral)) falhas.push('GERAL');
    }
    const semTeste = process.env.GANTOYS_COVERAGE_IGNORAR_FALTANDO === '1'
        ? []
        : toysSemTeste();

    const separador = '-'.repeat(78);
    console.log('\nCobertura por toy (harness jsdom, código do projeto)');
    console.log(separador);
    console.log(
        `  ${'grupo'.padEnd(LARGURA_GRUPO)}`
        + `${'lines'.padStart(8)}`
        + `${'branche'.padStart(9)}`
        + `${'functio'.padStart(9)}`
        + `${'stateme'.padStart(9)}  estado`
    );
    console.log(separador);
    for (const grupo of grupos) {
        const selecionado = !parcial || alvosGrupos.has(grupo);
        const estado = selecionado
            ? (abaixoDoLimite(resumos.get(grupo)) ? 'falha' : 'ok')
            : 'n/d';
        console.log(linhaDaTabela(grupo, resumos.get(grupo), estado));
    }
    console.log(separador);
    console.log(linhaDaTabela(
        'GERAL',
        geral,
        parcial ? 'n/d' : (abaixoDoLimite(geral) ? 'falha' : 'ok')
    ));
    console.log(separador);

    const escopo = parcial ? 'aos grupos selecionados' : 'por toy e no geral';
    console.log(`\nLimites: ${LIMITE}% ${escopo} (linhas, branches, funções, statements).\n`);
    if (semTeste.length) {
        console.log(`Toys sem teste: ${semTeste.join(', ')}.`);
    }
    console.log(`Testes em ${duracao.toFixed(1)}s.`);
    if (falhas.length || semTeste.length) {
        const partes = [];
        if (falhas.length) partes.push(`abaixo de ${LIMITE}%: ${falhas.join(', ')}`);
        if (semTeste.length) partes.push(`sem teste: ${semTeste.join(', ')}`);
        console.log(`Cobertura FALHOU (${partes.join('; ')}).`);
        process.exitCode = 1;
    } else {
        console.log(`Cobertura OK (${parcial ? 'grupos selecionados' : 'por toy e geral'}).`);
    }

    if (codigoTestes !== 0) {
        console.error(`Testes falharam (código ${codigoTestes}).`);
        process.exitCode = 1;
    }
}
