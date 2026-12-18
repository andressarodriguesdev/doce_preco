using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Precificacao.Api.Contracts;
using Precificacao.Api.Data;
using Precificacao.Api.Domain;

namespace Precificacao.Tests;

public class ContaTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static string EmailNovo() => $"conta_{Guid.NewGuid():N}@exemplo.com";

    [Fact]
    public async Task Cadastro_devolve_token_que_identifica_a_confeiteira()
    {
        var http = factory.CreateClient();
        var email = EmailNovo();

        var resp = await http.PostAsJsonAsync("/api/conta/cadastrar", new Cadastro("  Ana Doces ", email.ToUpperInvariant(), ApiFactory.SenhaTeste));

        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        var sessao = (await resp.Content.ReadFromJsonAsync<SessaoDto>(Json))!;
        Assert.Equal("Ana Doces", sessao.Usuario.Nome);
        Assert.Equal(email, sessao.Usuario.Email); // guardado em minúsculas
        Assert.True(sessao.ExpiraEm > DateTime.UtcNow.AddDays(29));

        http.DefaultRequestHeaders.Authorization = new("Bearer", sessao.Token);
        var eu = await http.GetFromJsonAsync<UsuarioDto>("/api/conta/eu", Json);
        Assert.Equal(sessao.Usuario.Id, eu!.Id);
    }

    [Theory]
    [InlineData("/api/insumos")]
    [InlineData("/api/receitas")]
    [InlineData("/api/vendas")]
    [InlineData("/api/configuracao")]
    [InlineData("/api/painel")]
    [InlineData("/api/conta/eu")]
    public async Task Sem_login_a_api_nao_responde(string rota)
    {
        var resp = await factory.CreateClient().GetAsync(rota);
        Assert.Equal(HttpStatusCode.Unauthorized, resp.StatusCode);
    }

    [Fact]
    public async Task Token_falso_e_recusado()
    {
        var http = factory.CreateClient();
        http.DefaultRequestHeaders.Authorization = new("Bearer", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.assinatura-inventada");
        Assert.Equal(HttpStatusCode.Unauthorized, (await http.GetAsync("/api/insumos")).StatusCode);
    }

    [Fact]
    public async Task Entrar_confere_a_senha_e_ignora_maiusculas_no_email()
    {
        var email = EmailNovo();
        ApiFactory.Conectar(factory.CreateClient(), email);
        var http = factory.CreateClient();

        var errada = await http.PostAsJsonAsync("/api/conta/entrar", new Entrada(email, "senha-errada-999"));
        var inexistente = await http.PostAsJsonAsync("/api/conta/entrar", new Entrada(EmailNovo(), ApiFactory.SenhaTeste));
        var certa = await http.PostAsJsonAsync("/api/conta/entrar", new Entrada($"  {email.ToUpperInvariant()} ", ApiFactory.SenhaTeste));

        Assert.Equal(HttpStatusCode.Unauthorized, errada.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, inexistente.StatusCode);
        // Mesma mensagem nos dois casos: não revela quais e-mails têm conta.
        Assert.Equal((await errada.Content.ReadFromJsonAsync<ProblemDetails>())!.Detail,
            (await inexistente.Content.ReadFromJsonAsync<ProblemDetails>())!.Detail);
        Assert.Equal(HttpStatusCode.OK, certa.StatusCode);
        Assert.False(string.IsNullOrEmpty((await certa.Content.ReadFromJsonAsync<SessaoDto>(Json))!.Token));
    }

    [Theory]
    [InlineData("", "ok@exemplo.com", "senha-segura-123", "nome")]
    [InlineData("Ana", "sem-arroba", "senha-segura-123", "email")]
    [InlineData("Ana", "ok@exemplo.com", "curta", "senha")]
    public async Task Cadastro_valida_os_campos(string nome, string email, string senha, string campo)
    {
        var resp = await factory.CreateClient().PostAsJsonAsync("/api/conta/cadastrar", new Cadastro(nome, email, senha));

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        Assert.Contains(campo, (await resp.Content.ReadFromJsonAsync<ValidationProblemDetails>())!.Errors.Keys);
    }

    [Fact]
    public async Task Nao_cadastra_o_mesmo_email_duas_vezes()
    {
        var email = EmailNovo();
        ApiFactory.Conectar(factory.CreateClient(), email);

        var resp = await factory.CreateClient().PostAsJsonAsync("/api/conta/cadastrar", new Cadastro("Outra", email, ApiFactory.SenhaTeste));

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        Assert.Contains("email", (await resp.Content.ReadFromJsonAsync<ValidationProblemDetails>())!.Errors.Keys);
    }

    [Fact]
    public async Task Cada_confeiteira_ve_e_altera_so_os_proprios_dados()
    {
        var ana = factory.CriarClienteLogado();
        var bia = factory.CriarClienteLogado();

        (await ana.PutAsJsonAsync("/api/configuracao", new ConfiguracaoDto(20, 500, 100, 0.45m), Json)).EnsureSuccessStatusCode();
        var insumo = (await (await ana.PostAsJsonAsync("/api/insumos",
            new SalvarInsumo("Chocolate da Ana", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 50), Json)).Content.ReadFromJsonAsync<InsumoDto>(Json))!;
        var receita = (await (await ana.PostAsJsonAsync("/api/receitas",
            new SalvarReceita("Brigadeiro da Ana", "Doces", 30, "unidades", 1, null, [new ItemEntrada(insumo.Id, 300)]), Json)).Content.ReadFromJsonAsync<ReceitaDto>(Json))!;
        var venda = (await (await ana.PostAsJsonAsync("/api/vendas", new RegistrarVenda(receita.Id, 10, null, null), Json)).Content.ReadFromJsonAsync<VendaDto>(Json))!;

        // Bia não vê nada da Ana nas listas…
        Assert.Empty((await bia.GetFromJsonAsync<List<InsumoDto>>("/api/insumos", Json))!);
        Assert.Empty((await bia.GetFromJsonAsync<List<ReceitaResumoDto>>("/api/receitas", Json))!);
        Assert.Empty((await bia.GetFromJsonAsync<VendasDoMesDto>("/api/vendas", Json))!.Vendas);
        var painel = (await bia.GetFromJsonAsync<PainelDto>("/api/painel", Json))!;
        Assert.Equal(0, painel.TotalReceitas);
        Assert.Equal(0, painel.VendasDoMes.QuantidadeVendas);
        Assert.NotEqual(0.45m, (await bia.GetFromJsonAsync<ConfiguracaoDto>("/api/configuracao", Json))!.MetaMargem);

        // …nem pelo id, nem para mudar ou apagar.
        Assert.Equal(HttpStatusCode.NotFound, (await bia.GetAsync($"/api/insumos/{insumo.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.GetAsync($"/api/receitas/{receita.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.GetAsync($"/api/receitas/{receita.Id}/precificacao")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.PutAsJsonAsync($"/api/insumos/{insumo.Id}",
            new SalvarInsumo("Invadido", TipoInsumo.Ingrediente, 1, UnidadeMedida.Grama, 1), Json)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.DeleteAsync($"/api/receitas/{receita.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bia.DeleteAsync($"/api/vendas/{venda.Id}")).StatusCode);

        // Nem usar o insumo da Ana numa receita dela, nem registrar venda da receita da Ana.
        var receitaComInsumoAlheio = await bia.PostAsJsonAsync("/api/receitas",
            new SalvarReceita("Cópia", "Doces", 1, "unidades", 0, null, [new ItemEntrada(insumo.Id, 1)]), Json);
        Assert.Equal(HttpStatusCode.BadRequest, receitaComInsumoAlheio.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await bia.PostAsJsonAsync("/api/vendas", new RegistrarVenda(receita.Id, 1, null, null), Json)).StatusCode);

        // Os dados da Ana continuam intactos.
        Assert.Equal("Chocolate da Ana", (await ana.GetFromJsonAsync<InsumoDto>($"/api/insumos/{insumo.Id}", Json))!.Nome);
        Assert.Single((await ana.GetFromJsonAsync<VendasDoMesDto>("/api/vendas", Json))!.Vendas);
    }

    [Fact]
    public async Task Limita_tentativas_de_login_por_minuto()
    {
        using var limitada = factory.WithWebHostBuilder(b => b.ConfigureAppConfiguration((_, c) =>
            c.AddInMemoryCollection(new Dictionary<string, string?> { ["Limites:TentativasContaPorMinuto"] = "3" })));
        var http = limitada.CreateClient();

        var status = new List<HttpStatusCode>();
        for (var i = 0; i < 5; i++)
            status.Add((await http.PostAsJsonAsync("/api/conta/entrar", new Entrada("ninguem@exemplo.com", "qualquer-coisa"))).StatusCode);

        Assert.Equal([HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized,
            HttpStatusCode.TooManyRequests, HttpStatusCode.TooManyRequests], status);
    }
}

/// <summary>Banco próprio: o teste depende de ainda não existir nenhuma conta.</summary>
public class PrimeiraContaTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    [Fact]
    public async Task Primeira_conta_fica_com_os_dados_de_antes_do_login_existir()
    {
        // Dados gravados sem dona, como os que já estavam no banco antes das contas.
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PrecificacaoDb>();
            db.Insumos.Add(new Insumo { Nome = "Leite condensado antigo", Tipo = TipoInsumo.Ingrediente, QuantidadeEmbalagem = 395, Unidade = UnidadeMedida.Grama, PrecoEmbalagem = 8 });
            db.Configuracoes.Add(new Configuracao { MetaMargem = 0.33m });
            await db.SaveChangesAsync();
        }

        var primeira = factory.CriarClienteLogado();
        var segunda = factory.CriarClienteLogado();

        Assert.Single((await primeira.GetFromJsonAsync<List<InsumoDto>>("/api/insumos", Json))!, i => i.Nome == "Leite condensado antigo");
        Assert.Equal(0.33m, (await primeira.GetFromJsonAsync<ConfiguracaoDto>("/api/configuracao", Json))!.MetaMargem);
        Assert.Empty((await segunda.GetFromJsonAsync<List<InsumoDto>>("/api/insumos", Json))!);
    }
}
