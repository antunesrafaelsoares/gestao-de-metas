# Atalho do iPhone: enviar treinos do Apple Saúde

O atalho lê os treinos de hoje no app Saúde e envia cada um para o app de metas.
Ele roda no iPhone e lê o mesmo banco do app Fitness: treinos do Watch, do próprio iPhone ou de apps como Strava.
Reenviar o mesmo treino não duplica nada: o servidor reconhece o treino pelo início + tipo.

> Os nomes das ações abaixo estão em português, com o nome em inglês entre parênteses.
> Se o seu iPhone mostrar um nome um pouco diferente, busque pelo termo em inglês.

## 1. Gere o token

No app de metas: **Ajustes → Apple Saúde (Atalhos) → Gerar novo token → Copiar token**.
O token aparece uma única vez. Na mesma tela está o **endereço** do atalho:

```
https://fvqufeznvigdwphvblys.supabase.co/functions/v1/ingest-workouts
```

## 2. Monte o atalho "Enviar treinos"

No app **Atalhos**, toque em **+** e adicione as ações nesta ordem:

1. **Buscar Amostras de Saúde** (*Find Health Samples*)
   - Tipo: **Treinos** (*Workouts*)
   - Filtro: **Data de Início** é **Hoje**
2. **Repetir com Cada** (*Repeat with Each*) item das Amostras de Saúde. Dentro da repetição:
   1. **Obter Detalhes das Amostras de Saúde** (*Get Details of Health Sample*) → **Tipo** (*Type*) do Item da Repetição.
   2. **Formatar Data** (*Format Date*): Data de Início do Item da Repetição, formato **ISO 8601**, **incluir hora** ligado.
   3. **Obter Tempo Entre Datas** (*Get Time Between Dates*): da Data de Início até a Data de Término do Item da Repetição, em **minutos**.
   4. **Obter Conteúdo do URL** (*Get Contents of URL*):
      - URL: o endereço do passo 1
      - Método: **POST**
      - Cabeçalhos: `Authorization` = `Bearer ` seguido do token (com um espaço depois de Bearer)
      - Corpo da Solicitação: **JSON**, com três campos de texto:
        - `type` → resultado do passo 2.1 (Tipo)
        - `start` → resultado do passo 2.2 (Data Formatada)
        - `duration_min` → resultado do passo 2.3 (Tempo Entre Datas)
3. Nomeie o atalho como **Enviar treinos**.

Teste: rode o atalho manualmente num dia em que você treinou. A resposta deve ser algo como
`{"inserted":1,"skipped":0,"invalid":0}`. Rodando de novo, vem `"inserted":0,"skipped":1`.
No app, **Ajustes** passa a mostrar "Último treino recebido do Saúde".

## 3. Crie as duas automações

Em **Atalhos → Automação → +**:

1. **Treino do Apple Watch** (*Apple Watch Workout*) → **Termina** (*Ends*) → qualquer treino
   → executar **Enviar treinos** → **Executar Imediatamente** (sem perguntar).
2. **Hora do Dia** (*Time of Day*) → **23:00**, **Diariamente**
   → executar **Enviar treinos** → **Executar Imediatamente**.

A segunda automação é a rede de segurança: pega qualquer treino que a primeira tenha perdido.

## Problemas comuns

| Resposta | Causa |
|---|---|
| `401 token ausente` | Cabeçalho `Authorization` faltando ou sem `Bearer `. |
| `401 token inválido ou revogado` | Token errado ou revogado. Gere outro em Ajustes. |
| `400 ...` | Corpo não é JSON. Confira "Corpo da Solicitação: JSON". |
| `409 abra o app...` | Faça o primeiro acesso no app antes. |
| `"invalid":1` | Algum campo veio vazio ou a data não está em ISO 8601. |

Treinos com menos de 10 minutos chegam ao app, mas não contam (limite ajustável na tela de Treino).
