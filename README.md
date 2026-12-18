<p align="center">
  <img src="docs/imagens/icone.png" width="120" alt="Ícone do Doce Preço: um bombom de chocolate numa forminha rosa" />
</p>

<h1 align="center">Doce Preço</h1>

<p align="center">
  <strong>Precificação feita para confeiteiras.</strong><br />
  Saiba quanto custa cada doce, quanto cobrar e quanto você lucrou de verdade no mês.
</p>

<p align="center">
  <img alt=".NET 10" src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" />
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white" />
  <img alt="React Native" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black" />
  <img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-C2566B" />
</p>

---

<p align="center">
  <img src="docs/imagens/inicio.png" width="240" alt="Tela inicial com o lucro médio e as vendas do mês" />
  &nbsp;
  <img src="docs/imagens/precificar.png" width="240" alt="Tela de precificação com a composição do custo e o preço sugerido" />
  &nbsp;
  <img src="docs/imagens/vendas.png" width="240" alt="Resumo de vendas do mês com lucro e receitas que mais lucraram" />
</p>

## Por que existe

Muita confeiteira define o preço "de olho": soma o chocolate e o leite condensado, arredonda e torce para sobrar alguma coisa. O Doce Preço faz a conta completa — ingredientes, embalagens, horas de trabalho e as contas da casa — e mostra, em linguagem simples, **quanto cobrar** e **quanto disso é lucro**.

## O que o app faz

- **Insumos** — cadastre ingredientes e embalagens pelo preço que pagou na embalagem. O app calcula o custo por grama, mililitro ou unidade e avisa quando um preço subiu.
- **Receitas** — monte cada receita com seus insumos, rendimento e tempo de preparo. O custo é recalculado sozinho quando um insumo muda de preço.
- **Precificação** — veja a composição do custo e o preço sugerido da receita inteira e por unidade. Arraste a régua para simular outras margens.
- **Dois jeitos de precificar** — escolhidos no perfil:
  - **Completa**: ingredientes + embalagens + sua hora de trabalho + contas fixas (luz, gás, água…).
  - **Só insumos**: apenas o que vai no doce, para quem ainda não quer cobrar a própria hora.
- **Meta de lucro** — defina uma meta no perfil e todas as receitas seguem ela. Se quiser, uma receita pode ter margem própria.
- **Conta própria** — cada confeiteira entra com e-mail e senha e vê só as próprias receitas, insumos e vendas.
- **Vendas** — registre o que vendeu (uma parte ou a receita inteira), com o preço sugerido já preenchido. O resumo do mês mostra quanto entrou, quanto foi lucro, o que mais deu lucro e quanto você deixou de ganhar vendendo abaixo do sugerido.

<p align="center">
  <img src="docs/imagens/receitas.png" width="180" alt="Lista de receitas" />
  <img src="docs/imagens/insumos.png" width="180" alt="Lista de insumos com alertas de aumento de preço" />
  <img src="docs/imagens/registrar-venda.png" width="180" alt="Tela de registrar venda" />
  <img src="docs/imagens/perfil.png" width="180" alt="Perfil com o modo de precificação e a meta de lucro" />
</p>

## Como o preço é calculado

```
custo dos ingredientes = Σ (quantidade usada × preço da embalagem ÷ quantidade da embalagem)
custo das embalagens   = mesma conta, para caixas, forminhas, fitas…
mão de obra            = horas de preparo × valor da sua hora            (só no modo Completa)
contas fixas           = horas de preparo × (contas do mês ÷ horas trabalhadas no mês)   (só no modo Completa)

custo total     = soma do que entra no modo escolhido
preço sugerido  = custo total ÷ (1 − margem)
preço por unidade = preço sugerido ÷ rendimento
```

A margem é **sobre o preço de venda**: com 40%, de cada R$ 100 cobrados, R$ 40 são lucro. É por isso que o preço é `custo ÷ 0,60`, e não `custo × 1,40`.

Cada venda guarda o custo e o preço sugerido **do dia em que foi registrada**. Se o chocolate subir depois, o lucro das vendas antigas não muda.

## Segurança

- Senhas guardadas só como hash (PBKDF2, pelo `PasswordHasher` do ASP.NET Core).
- Login com token JWT de 30 dias, guardado no celular pelo SecureStore (Keystore no Android, Keychain no iPhone).
- Cada registro tem dona; filtros globais do Entity Framework impedem ver ou alterar dados de outra conta, inclusive pelo id.
- Limite de 10 tentativas de cadastro/login por minuto por IP e de 300 requisições por minuto por conta.
- Testes automatizados cobrem o isolamento entre contas e o limite de tentativas.

## Design

Visual de confeitaria em tons de chocolate, creme e morango, com bombons em 3D desenhados só com gradientes e cartões de vidro fosco. Títulos em **Fraunces** e textos em **Plus Jakarta Sans**.

## Tecnologias

| Parte | Tecnologia |
|---|---|
| API | .NET 10 (minimal APIs), Entity Framework Core, PostgreSQL (Npgsql) |
| App | Expo SDK 58, React Native 0.88, Expo Router, TypeScript, React Compiler |
| Testes | xUnit — cálculo de preço, registro de vendas e a API de ponta a ponta |
| Build do app | EAS Build (gera o APK na nuvem, sem Android Studio) |

## Estrutura

```
api/        API .NET (Domain, Services, Endpoints, Data, Contracts)
mobile/     App Expo (telas em src/app, componentes em src/components)
tests/      Testes xUnit
docs/       Imagens deste README
```

### Rotas da API

Todas, menos cadastrar e entrar, exigem o cabeçalho `Authorization: Bearer <token>`.

| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/conta/cadastrar` | Cria a conta e devolve o token |
| POST | `/api/conta/entrar` | Entra com e-mail e senha e devolve o token |
| GET | `/api/conta/eu` | Confeiteira conectada |
| GET/POST | `/api/insumos` | Lista e cadastra insumos |
| GET/PUT/DELETE | `/api/insumos/{id}` | Consulta, altera e exclui um insumo |
| GET/POST | `/api/receitas` | Lista e cadastra receitas |
| GET/PUT/DELETE | `/api/receitas/{id}` | Consulta, altera e exclui uma receita |
| GET | `/api/receitas/{id}/precificacao?margem=&modo=` | Simula o preço com outra margem ou modo |
| GET/PUT | `/api/configuracao` | Valor da hora, contas fixas, meta e modo de precificação |
| GET/POST | `/api/vendas?mes=aaaa-mm` | Vendas e resumo do mês; registra uma venda |
| DELETE | `/api/vendas/{id}` | Apaga uma venda |
| GET | `/api/painel` | Dados da tela inicial |

## Rodando no seu computador

### Pré-requisitos

- [.NET SDK 10](https://dotnet.microsoft.com/download)
- [PostgreSQL](https://www.postgresql.org/download/)
- [Node.js](https://nodejs.org/) 20 ou mais novo
- No celular, o app **Expo Go** (Play Store / App Store) — opcional

### 1. Segredos: banco e login

A senha do banco e a chave que assina os logins **não ficam no código**. Guarde as duas no user-secrets do .NET (uma vez por computador):

```bash
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Database=precificacao;Username=postgres;Password=SUA_SENHA" --project api
dotnet user-secrets set "Jwt:Chave" "uma-frase-aleatoria-com-pelo-menos-32-caracteres" --project api
```

Na nuvem, use as variáveis de ambiente `ConnectionStrings__Default` e `Jwt__Chave`.

O banco e as tabelas são criados na primeira execução, já com receitas de exemplo. A **primeira conta criada** fica com esses dados (e com qualquer dado de antes do login existir).

### 2. API

```bash
dotnet run --project api --launch-profile http   # só neste computador
dotnet run --project api --launch-profile rede   # visível na rede de casa (para testar no celular)
```

A API sobe em `http://localhost:5215`. Em desenvolvimento, a especificação OpenAPI fica em `/openapi/v1.json`.

### 3. App

```bash
cd mobile
npm install
npx expo start
```

- Tecle **w** para abrir no navegador.
- Ou leia o QR code com o **Expo Go**, com o celular no mesmo Wi-Fi do computador. O app encontra a API sozinho no computador que roda o Expo (porta 5215 liberada no firewall).

Para apontar para outra API, defina `EXPO_PUBLIC_API_URL` (por exemplo, `https://api.exemplo.com`).

### 4. Testes

```bash
dotnet test
```

Os testes de API criam um banco temporário no mesmo PostgreSQL e o apagam no final.

No app:

```bash
cd mobile
npx tsc --noEmit
npx expo lint
```

## Publicando a API na nuvem (Render + Neon)

A API roda no **Render** e o banco no **Neon**, os dois com plano grátis. O `Dockerfile` da raiz empacota só a API, e o `render.yaml` descreve o serviço.

1. No **Neon**, crie um projeto na região **AWS US East 1 (N. Virginia)**, perto do Render, e copie a *connection string* (`postgresql://...`). A API aceita esse formato direto.
2. No **Render**, escolha **New → Blueprint**, aponte para este repositório e cole a connection string em `ConnectionStrings__Default`. A chave do login (`Jwt__Chave`) é gerada sozinha pelo Render.
3. O endereço `https://doce-preco-api.onrender.com` (ou parecido) é o que o APK vai usar.

A API roda em modo Production: sem a documentação OpenAPI, só com HTTPS e sem dados de exemplo. No plano grátis do Render ela dorme depois de 15 minutos sem uso, e o primeiro acesso depois disso demora cerca de um minuto.

Variáveis opcionais: `Proxy__Saltos` e `Proxy__CabecalhoIp` ajustam de onde vem o IP de quem acessa (usado no limite de tentativas); `Diagnostico__Ip=true` liga `/saude/ip` para conferir isso.

## Gerando o APK para Android

O build é feito na nuvem pelo [EAS Build](https://docs.expo.dev/build/introduction/), sem Android Studio:

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile teste
```

No fim aparece um link para baixar o APK e instalar direto no celular.

O ícone e a tela de abertura são desenhados por código; para ajustar, edite e rode:

```bash
cd mobile
node scripts/gerar-icones.js
```

## Próximos passos

- [ ] Hospedar a API e o banco na nuvem, com HTTPS
- [ ] Migrations do Entity Framework para versionar o banco
- [ ] Publicação na Play Store

## Licença

[MIT](LICENSE)
