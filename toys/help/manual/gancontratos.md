# Contratos (tabela)

Gera uma tabela de contratos a partir de uma tabela copiada do e-mail: número do processo, pasta cliente, réu e data da contratação, seguidas das demais colunas da entrada.

## Entrada

Cole a tabela no campo principal. O toy aceita TSV, CSV com vírgula, CSV com ponto e vírgula, campos separados por barra vertical e colunas alinhadas por dois ou mais espaços.

Linhas antes do cabeçalho, como a saudação do e-mail e o assunto, são ignoradas. O cabeçalho pode estar em qualquer posição e pode repetir no meio da colagem.

O mapeamento usa apelidos, não a posição da coluna:

- `Número atual do processo`, `Núm. Processo`, `Processo` e `CNJ` formam o número do processo.
- `Pasta`, `Pasta Cliente`, `Pasta do Cliente` e `Núm. Cli` formam a pasta cliente.
- `Parte Ré`, `Réu`, `Cliente`, `Cliente(segmento)` e `Carteira` formam o réu. Quando `Cliente(segmento)` e `Carteira` existem, o réu recebe `Cliente(segmento)` e `Carteira` sai como coluna adicional.
- `Data Entrada`, `Data de Cadastro`, `Contratação` e `Data` formam a data da contratação.
- `Executor`, `Executores` e `Responsável` identificam o executor.

## Filtro do executor

Só entram as linhas do executor `Fernando Henrique`. A comparação ignora maiúsculas, minúsculas e acentos. Linhas de outros executores são descartadas e contadas no aviso do resultado.

Quando uma tabela não tem coluna de executor, todas as linhas entram.

## Colunas adicionais

Depois das quatro colunas fixas, o toy acrescenta as outras colunas reconhecidas da tabela, com o cabeçalho original e na ordem da entrada. Exemplos: `DATA AUDIENCIA`, `CARTEIRA`, `ADV RESPONSÁVEL`, `Objeto Padrão` e `Assunto`.

Uma coluna adicional vazia em todas as linhas do resultado é descartada. A coluna do executor não é copiada.

## Colunas ausentes

Use os campos opcionais `Réu (cliente) quando a tabela não tiver a coluna` e `Pasta Cliente quando a tabela não tiver a coluna`. A coluna da tabela tem prioridade sobre o campo.

Sem o campo preenchido, o toy ainda tenta:

- o réu na frase `Segue <cliente> para cadastro`, copiada junto do corpo do e-mail;
- a pasta cliente no assunto, no trecho depois do CNJ, como em `PROCESSO - 0814150-04.2026.8.19.0206 - NOME - 5365752 - FAB`.

## Tabela sem cabeçalho

Também entra uma linha sem cabeçalho. O toy procura o CNJ no campo do processo, a data no campo de data e o nome `Fernando Henrique` no campo do executor. A pasta cliente é o campo numérico mais próximo do processo; o réu é o campo anterior ao executor.

```text
02/12/2026	2600948960	5001377-55.2026.8.08.0051	AGUARDANDO TIPIFICACAO CONECTAJUR	4785 - GES.PROC.JUD.TERCEIR	AGUARDANDO TIPIFICACAO CONECTAJUR	BRADESCO	FERNANDO HENRIQUE
```

Uma linha sem cabeçalho só entra quando contém `Fernando Henrique`.

## Saída

A tabela da tela mostra os cabeçalhos. As quatro primeiras colunas são `Núm. Processo`, `Pasta Cliente`, `Réu` e `Data da Contratação`.

Cada processamento acrescenta as linhas novas ao fim da tabela. Se a tabela nova tiver uma coluna que ainda não existe, a coluna entra no fim e as linhas antigas recebem vazio. Se a tabela nova não tiver uma coluna existente, as linhas novas recebem vazio nessa coluna.

O botão `Limpar`, ao lado de `Processar`, apaga a entrada, os campos opcionais e a tabela acumulada.

- **Copiar TSV** — copia a tabela acumulada para a área de transferência em TSV, sem cabeçalho.
- **Baixar CSV** — baixa `contratos.csv` com a tabela acumulada, com cabeçalho, em UTF-8 com marca de ordem de bytes e campos separados por ponto e vírgula.

O número do processo sai no padrão CNJ quando tem 20 dígitos. A data sai em `dd/mm/aaaa`; datas não reconhecidas são mantidas como vieram. A pasta cliente e o réu são preservados, sem mudar maiúsculas, acentos ou pontuação.

## Avisos

O resultado informa quantas linhas foram ignoradas por outro executor e quantas linhas ficaram sem pasta cliente, sem réu ou sem data.

## Dependências

Nenhuma dependência externa e nenhum download: o toy roda offline, dentro do próprio navegador.
