using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Precificacao.Api.Contracts;
using Precificacao.Api.Data;
using Precificacao.Api.Domain;

namespace Precificacao.Tests;

/// <summary>
/// Sobe a API apontando para um banco PostgreSQL temporário (mesmo servidor da conexão "Default"),
/// criado para esta execução e apagado no final.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    private readonly string _banco = $"precificacao_teste_{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) =>
        {
            var conexao = new NpgsqlConnectionStringBuilder(config.Build().GetConnectionString("Default")) { Database = _banco };
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = conexao.ConnectionString,
                ["Seed:DadosExemplo"] = "false",
                ["Jwt:Chave"] = "chave-de-teste-com-mais-de-32-caracteres-0123456789",
                ["Limites:TentativasContaPorMinuto"] = "1000",
            });
        });
    }

    public const string SenhaTeste = "senha-segura-123";

    /// <summary>Cliente já conectado com uma conta nova (cada teste com a sua, dados separados).</summary>
    public HttpClient CriarClienteLogado(string? email = null) => Conectar(CreateClient(), email);

    public static HttpClient Conectar(HttpClient http, string? email = null)
    {
        email ??= $"teste_{Guid.NewGuid():N}@exemplo.com";
        var resp = http.PostAsJsonAsync("/api/conta/cadastrar", new Cadastro("Confeiteira Teste", email, SenhaTeste)).GetAwaiter().GetResult();
        resp.EnsureSuccessStatusCode();
        var sessao = resp.Content.ReadFromJsonAsync<SessaoDto>().GetAwaiter().GetResult()!;
        http.DefaultRequestHeaders.Authorization = new("Bearer", sessao.Token);
        return http;
    }

    public override async ValueTask DisposeAsync()
    {
        using (var scope = Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<PrecificacaoDb>().Database.EnsureDeletedAsync();
        await base.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}

public class ApiTests : IClassFixture<ApiFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
    private readonly HttpClient _http;

    public ApiTests(ApiFactory factory) => _http = factory.CriarClienteLogado();

    private async Task<InsumoDto> CriarInsumo(string nome, TipoInsumo tipo, decimal qtd, UnidadeMedida unidade, decimal preco)
    {
        var resp = await _http.PostAsJsonAsync("/api/insumos", new SalvarInsumo(nome, tipo, qtd, unidade, preco), Json);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<InsumoDto>(Json))!;
    }

    private async Task DefinirConfiguracao() =>
        (await _http.PutAsJsonAsync("/api/configuracao", new ConfiguracaoDto(15, 640, 160, 0.5m), Json)).EnsureSuccessStatusCode();

    private async Task<ReceitaDto> CriarBolo(string nome = "Bolo de brigadeiro", decimal? margem = 0.40m)
    {
        var mix = await CriarInsumo($"Mix {nome}", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 48.20m);
        var caixa = await CriarInsumo($"Caixa {nome}", TipoInsumo.Embalagem, 1, UnidadeMedida.Unidade, 6.50m);
        var resp = await _http.PostAsJsonAsync("/api/receitas",
            new SalvarReceita(nome, "Bolos", 20, "fatias", 2, margem, [new ItemEntrada(mix.Id, 1000), new ItemEntrada(caixa.Id, 1)]), Json);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<ReceitaDto>(Json))!;
    }

    [Fact]
    public async Task Cria_e_lista_insumos_com_custo_por_unidade()
    {
        var criado = await CriarInsumo("Leite condensado", TipoInsumo.Ingrediente, 395, UnidadeMedida.Grama, 7.90m);

        var lista = await _http.GetFromJsonAsync<List<InsumoDto>>("/api/insumos", Json);

        var leite = Assert.Single(lista!, i => i.Id == criado.Id);
        Assert.Equal(0.02m, Math.Round(leite.CustoPorUnidade, 2));
    }

    [Fact]
    public async Task Alterar_preco_registra_variacao()
    {
        var choco = await CriarInsumo("Chocolate 50%", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 49m);

        var resp = await _http.PutAsJsonAsync($"/api/insumos/{choco.Id}", new SalvarInsumo("Chocolate 50%", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 54.88m), Json);
        var atualizado = await resp.Content.ReadFromJsonAsync<InsumoDto>(Json);

        Assert.Equal(49m, atualizado!.PrecoAnterior);
        Assert.Equal(0.12m, atualizado.VariacaoPreco);
    }

    [Fact]
    public async Task Insumo_invalido_e_rejeitado()
    {
        var resp = await _http.PostAsJsonAsync("/api/insumos", new SalvarInsumo("", TipoInsumo.Ingrediente, 0, UnidadeMedida.Grama, -1), Json);

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task Receita_traz_precificacao_completa()
    {
        await DefinirConfiguracao();
        var bolo = await CriarBolo();

        var p = await _http.GetFromJsonAsync<PrecificacaoDto>($"/api/receitas/{bolo.Id}/precificacao", Json);

        Assert.Equal(92.70m, p!.CustoTotal);
        Assert.Equal(154.50m, p.PrecoSugerido);
        Assert.Equal(7.73m, p.PrecoPorUnidade);
    }

    [Fact]
    public async Task Mudar_a_meta_recalcula_so_as_receitas_que_seguem_a_meta()
    {
        await DefinirConfiguracao(); // meta 50%
        var segue = await CriarBolo("Bolo que segue a meta", margem: null);
        var propria = await CriarBolo("Bolo com margem própria", margem: 0.40m);
        Assert.Equal(185.40m, segue.Precificacao.PrecoSugerido);

        try
        {
            (await _http.PutAsJsonAsync("/api/configuracao", new ConfiguracaoDto(15, 640, 160, 0.20m), Json)).EnsureSuccessStatusCode();

            var a = await _http.GetFromJsonAsync<ReceitaDto>($"/api/receitas/{segue.Id}", Json);
            var b = await _http.GetFromJsonAsync<ReceitaDto>($"/api/receitas/{propria.Id}", Json);
            Assert.Null(a!.MargemPropria);
            Assert.Equal(0.20m, a.Precificacao.Margem);
            Assert.Equal(115.88m, a.Precificacao.PrecoSugerido);
            Assert.Equal(0.40m, b!.Precificacao.Margem);
            Assert.Equal(154.50m, b.Precificacao.PrecoSugerido);

            // Voltar a receita para a meta é salvar a margem própria vazia.
            var dados = new SalvarReceita(b.Nome, b.Categoria, b.Rendimento, b.UnidadeRendimento, b.TempoPreparoHoras, null,
                b.Itens.Select(i => new ItemEntrada(i.InsumoId, i.Quantidade)).ToList());
            var volta = await (await _http.PutAsJsonAsync($"/api/receitas/{b.Id}", dados, Json)).Content.ReadFromJsonAsync<ReceitaDto>(Json);
            Assert.Equal(0.20m, volta!.Precificacao.Margem);
        }
        finally
        {
            await DefinirConfiguracao();
        }
    }

    [Fact]
    public async Task Precificacao_aceita_simular_o_modo_parcial()
    {
        await DefinirConfiguracao();
        var bolo = await CriarBolo("Bolo só insumos");

        var p = await _http.GetFromJsonAsync<PrecificacaoDto>($"/api/receitas/{bolo.Id}/precificacao?modo=Parcial", Json);

        Assert.Equal(ModoPrecificacao.Parcial, p!.Modo);
        Assert.Equal(54.70m, p.CustoTotal);
        Assert.Equal(91.17m, p.PrecoSugerido);
    }

    [Fact]
    public async Task Configuracao_no_modo_parcial_muda_os_precos_das_receitas()
    {
        var bolo = await CriarBolo("Bolo da configuração");
        try
        {
            var resp = await _http.PutAsJsonAsync("/api/configuracao",
                new ConfiguracaoDto(15, 640, 160, 0.5m, ModoPrecificacao.Parcial), Json);
            resp.EnsureSuccessStatusCode();
            Assert.Equal(ModoPrecificacao.Parcial, (await resp.Content.ReadFromJsonAsync<ConfiguracaoDto>(Json))!.Modo);

            var receita = await _http.GetFromJsonAsync<ReceitaDto>($"/api/receitas/{bolo.Id}", Json);
            Assert.Equal(ModoPrecificacao.Parcial, receita!.Precificacao.Modo);
            Assert.Equal(91.17m, receita.Precificacao.PrecoSugerido);
        }
        finally
        {
            await DefinirConfiguracao(); // volta ao modo completo para os outros testes
        }
    }

    [Fact]
    public async Task Precificacao_aceita_simular_outra_margem()
    {
        await DefinirConfiguracao();
        var bolo = await CriarBolo("Bolo simulado");

        var p = await _http.GetFromJsonAsync<PrecificacaoDto>($"/api/receitas/{bolo.Id}/precificacao?margem=0.5", Json);

        Assert.Equal(185.40m, p!.PrecoSugerido);
    }

    [Fact]
    public async Task Margem_invalida_na_simulacao_e_rejeitada()
    {
        var bolo = await CriarBolo("Bolo margem ruim");

        var resp = await _http.GetAsync($"/api/receitas/{bolo.Id}/precificacao?margem=1.2");

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task Receita_com_insumo_inexistente_e_rejeitada()
    {
        var resp = await _http.PostAsJsonAsync("/api/receitas",
            new SalvarReceita("Fantasma", "Bolos", 1, "unidades", 1, 0.4m, [new ItemEntrada(999_999, 10)]), Json);

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task Nao_exclui_insumo_usado_em_receita()
    {
        var bolo = await CriarBolo("Bolo em uso");

        var resp = await _http.DeleteAsync($"/api/insumos/{bolo.Itens[0].InsumoId}");

        Assert.Equal(HttpStatusCode.Conflict, resp.StatusCode);
    }

    [Fact]
    public async Task Exclui_receita()
    {
        var bolo = await CriarBolo("Bolo descartável");

        Assert.Equal(HttpStatusCode.NoContent, (await _http.DeleteAsync($"/api/receitas/{bolo.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _http.GetAsync($"/api/receitas/{bolo.Id}")).StatusCode);
    }

    [Fact]
    public async Task Painel_resume_margens_e_aumentos()
    {
        await DefinirConfiguracao();
        await CriarBolo("Bolo do painel");
        var acucar = await CriarInsumo("Açúcar", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 5m);
        await _http.PutAsJsonAsync($"/api/insumos/{acucar.Id}", new SalvarInsumo("Açúcar", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 6m), Json);

        var painel = await _http.GetFromJsonAsync<PainelDto>("/api/painel", Json);

        Assert.Equal(0.5m, painel!.MetaMargem);
        Assert.True(painel.TotalReceitas >= 1);
        Assert.True(painel.InsumosComAumento >= 1);
        Assert.InRange(painel.ReceitasRecentes.Count, 1, 3);
    }
}
