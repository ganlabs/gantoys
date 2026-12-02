#!/usr/bin/env node
/**
 * Mostra as lacunas de cobertura de um grupo (app, toy ou shared).
 *
 * Lê o relatório JSON da última execução (`coverage/coverage-final.json`). Se
 * ele não existir, usa a execução mais recente em `.coverage/run-*`.
 *
 * Uso: node testkit/coverage/detalhe.mjs <toy>
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import pacoteCobertura from 'istanbul-lib-coverage';
import { RAIZ, grupoDoArquivo, lerParciais } from './relatorio.mjs';

const { createCoverageMap } = pacoteCobertura;
const grupo = process.argv[2];

function diretorioMaisRecente(base) {
    if (!existsSync(base)) return null;
    const execucoes = readdirSync(base, { withFileTypes: true })
        .filter((entrada) => entrada.isDirectory() && entrada.name.startsWith('run-'))
        .map((entrada) => {
            const diretorio = path.join(base, entrada.name);
            return { diretorio, mtime: statSync(diretorio).mtimeMs };
        })
        .sort((a, b) => b.mtime - a.mtime);
    return execucoes[0]?.diretorio ?? base;
}

function carregarMapa() {
    const ambiente = process.env.GANTOYS_COVERAGE_DIR;
    const arquivoFinal = path.join(RAIZ, 'coverage', 'coverage-final.json');
    if (!ambiente && existsSync(arquivoFinal)) {
        return createCoverageMap(JSON.parse(readFileSync(arquivoFinal, 'utf8')));
    }
    const base = ambiente
        ? path.resolve(ambiente)
        : path.join(RAIZ, '.coverage');
    const diretorio = diretorioMaisRecente(base);
    if (!diretorio) return null;
    return lerParciais(diretorio).mapa;
}

function linhasSemCobertura(arquivo) {
    return arquivo.getUncoveredLines()
        .map((linha) => Number(linha))
        .filter((linha) => Number.isFinite(linha))
        .sort((a, b) => a - b);
}

function branchesSemCobertura(arquivo) {
    return Object.entries(arquivo.getBranchCoverageByLine())
        .map(([linha, dados]) => ({ linha: Number(linha), ...dados }))
        .filter((dados) => dados.coverage < 100)
        .sort((a, b) => a.linha - b.linha);
}

function funcoesSemCobertura(arquivo) {
    const funcoes = [];
    for (const [identificador, funcao] of Object.entries(arquivo.fnMap)) {
        if ((arquivo.f[identificador] ?? 0) > 0) continue;
        funcoes.push({
            linha: funcao.decl.start.line,
            nome: funcao.name || '(anônima)'
        });
    }
    return funcoes.sort((a, b) => a.linha - b.linha);
}

if (!grupo || grupo === '--help' || grupo === '-h') {
    console.error('Uso: node testkit/coverage/detalhe.mjs <app|toy|shared>');
    process.exit(1);
}

const mapa = carregarMapa();
if (!mapa) {
    console.error('Nenhum relatório de cobertura encontrado. Rode npm test primeiro.');
    process.exit(1);
}

const arquivos = mapa.files().filter((chave) => grupoDoArquivo(chave) === grupo).sort();
if (!arquivos.length) {
    console.error(`Grupo sem cobertura no relatório: ${grupo}.`);
    process.exit(1);
}

console.log(`Cobertura detalhada: ${grupo}`);
for (const chave of arquivos) {
    const arquivo = mapa.fileCoverageFor(chave);
    const linhas = linhasSemCobertura(arquivo);
    const branches = branchesSemCobertura(arquivo);
    const funcoes = funcoesSemCobertura(arquivo);

    console.log(`\n${chave}`);
    console.log(linhas.length
        ? `  linhas sem cobertura: ${linhas.join(', ')}`
        : '  linhas sem cobertura: nenhuma');

    if (branches.length) {
        console.log('  branches sem cobertura:');
        for (const branch of branches) {
            console.log(`    linha ${branch.linha}: ${branch.covered}/${branch.total}`);
        }
    } else {
        console.log('  branches sem cobertura: nenhum');
    }

    if (funcoes.length) {
        console.log('  funções sem cobertura:');
        for (const funcao of funcoes) {
            console.log(`    linha ${funcao.linha}: ${funcao.nome}`);
        }
    } else {
        console.log('  funções sem cobertura: nenhuma');
    }
}
