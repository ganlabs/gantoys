# Contratações (tabela)

Gera uma tabela de contratações a partir de uma tabela copiada do e-mail: número do processo, pasta cliente, réu e data da contratação, seguidas das demais colunas da entrada.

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

O valor `SEM ADVOGADO` ou `SEM ADV` não entra em `Réu`. Ele vai para a coluna adicional `ADV RESPONSÁVEL`. Se essa coluna não existir, `Réu` fica vazio.

## Colunas ausentes

Quando a tabela não tem a coluna de Pasta Cliente, o número do processo repete nessa coluna. Para o réu, use o campo `Nome do réu`: se estiver preenchido, ele substitui o réu da tabela; se estiver vazio, vale o réu da tabela. Sem coluna e sem campo, a coluna fica vazia.

## Tabela sem cabeçalho

Também entra uma linha sem cabeçalho. O toy procura o CNJ no campo do processo, a data no campo de data e o nome `Fernando Henrique` no campo do executor. A pasta cliente é o campo numérico mais próximo do processo, mesmo com menos de 20 dígitos; sem esse campo, o processo repete na pasta. O réu é o primeiro campo anterior ao executor que não seja `SEM ADVOGADO`; se não houver, fica vazio.

```text
02/12/2026	2600948960	5001377-55.2026.8.08.0051	AGUARDANDO TIPIFICACAO CONECTAJUR	4785 - GES.PROC.JUD.TERCEIR	AGUARDANDO TIPIFICACAO CONECTAJUR	BRADESCO	FERNANDO HENRIQUE
```

Uma linha sem cabeçalho só entra quando contém `Fernando Henrique`.

## Saída

A tabela da tela mostra os cabeçalhos. As quatro primeiras colunas são `Núm. Processo`, `Pasta Cliente`, `Réu` e `Data da Contratação`.

Cada processamento acrescenta as linhas novas ao fim da tabela. Se a tabela nova tiver uma coluna que ainda não existe, a coluna entra no fim e as linhas antigas recebem vazio. Se a tabela nova não tiver uma coluna existente, as linhas novas recebem vazio nessa coluna.

O botão `Limpar entrada` apaga somente o texto colado; a tabela e o nome do réu continuam. O botão `Limpar` apaga a entrada, o nome do réu e a tabela acumulada.

- **Copiar TSV** — copia as quatro colunas principais da tabela acumulada para a área de transferência em TSV, sem cabeçalho.
- **Baixar CSV** — baixa `contratacoes_<dd-mm-aaaa>_<hh-mm>.csv` com a tabela completa, com cabeçalho, em UTF-8 com marca de ordem de bytes e campos separados por ponto e vírgula.

O número do processo sai no padrão CNJ quando tem 20 dígitos. A data sai em `dd/mm/aaaa`; datas não reconhecidas são mantidas como vieram. A pasta cliente e o réu são preservados, sem mudar maiúsculas, acentos ou pontuação.

## Avisos

O resultado informa quantas linhas foram ignoradas por outro executor e quantas linhas ficaram sem réu ou sem data.

## Dependências

Nenhuma dependência externa e nenhum download: o toy roda offline, dentro do próprio navegador.
