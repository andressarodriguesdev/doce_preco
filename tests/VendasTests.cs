using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Precificacao.Api.Contracts;
using Precificacao.Api.Domain;
using Precificacao.Api.Services;

namespace Precificacao.Tests;

public class RegistroVendaTests
{
    private static (Receita, Configuracao) Bolo()
    {
        var mix = new Insumo { Nome = "Mix", Tipo = TipoInsumo.Ingrediente, QuantidadeEmbalagem = 1000, Unidade = UnidadeMedida.Grama, PrecoEmbalagem = 48.20m };
        var caixa = new Insumo { Nome = "Caixa", Tipo = TipoInsumo.Embalagem, QuantidadeEmbalagem = 1, Unidade = UnidadeMedida.Unidade, PrecoEmbalagem = 6.50m };
        var receita = new Receita
        {
            Id = 1, Nome = "Bolo", Rendimento = 20, UnidadeRendimento = "fatias", TempoPreparoHoras = 2, MargemPropria = 0.40m,
            Itens = { new ItemReceita { Insumo = mix, Quantidade = 1000 }, new ItemReceita { Insumo = caixa, Quantidade = 1 } },
        };
        return (receita, new Configuracao { ValorHoraTrabalho = 15, CustosFixosMensais = 640, HorasTrabalhadasMes = 160, MetaMargem = 0.5m });
    }

    [Fact]
    public void Bolo_inteiro_sem_valor_informado_usa_o_preco_sugerido()
    {
        var (receita, config) = Bolo();

        var v = RegistroVenda.Criar(receita, config, quantidade: 20, valorRecebido: null, new DateOnly(2026, 12, 18));

        Assert.Equal(154.50m, v.ValorSugerido);
        Assert.Equal(154.50m, v.ValorRecebido);
        Assert.Equal(92.70m, v.Custo);
        Assert.Equal(61.80m, v.Lucro);
        Assert.Equal("Bolo", v.NomeReceita);
    }

    [Fact]
    public void Venda_por_fatia_e_proporcional_e_aceita_desconto()
    {
        var (receita, config) = Bolo();

        // 5 fatias = 1/4 do bolo: sugerido 38,63 e custo 23,18; ela cobrou R$ 35.
        var v = RegistroVenda.Criar(receita, config, quantidade: 5, valorRecebido: 35m, new DateOnly(2026, 12, 18));

        Assert.Equal(38.63m, v.ValorSugerido);
        Assert.Equal(23.18m, v.Custo);
        Assert.Equal(35m, v.ValorRecebido);
        Assert.Equal(11.82m, v.Lucro);
    }

    [Fact]
    public void Quantidade_zero_e_rejeitada()
    {
        var (receita, config) = Bolo();
        Assert.Throws<ArgumentOutOfRangeException>(() => RegistroVenda.Criar(receita, config, 0, null, new DateOnly(2026, 12, 18)));
    }
}

public class VendasApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
    private readonly HttpClient _http = factory.CriarClienteLogado();

    private async Task<ReceitaDto> CriarBolo(string nome)
    {
        (await _http.PutAsJsonAsync("/api/configuracao", new ConfiguracaoDto(15, 640, 160, 0.5m), Json)).EnsureSuccessStatusCode();
        async Task<InsumoDto> Insumo(string n, TipoInsumo t, decimal q, UnidadeMedida u, decimal p) =>
            (await (await _http.PostAsJsonAsync("/api/insumos", new SalvarInsumo(n, t, q, u, p), Json)).Content.ReadFromJsonAsync<InsumoDto>(Json))!;
        var mix = await Insumo($"Mix {nome}", TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 48.20m);
        var caixa = await Insumo($"Caixa {nome}", TipoInsumo.Embalagem, 1, UnidadeMedida.Unidade, 6.50m);
        var resp = await _http.PostAsJsonAsync("/api/receitas",
            new SalvarReceita(nome, "Bolos", 20, "fatias", 2, 0.40m, [new ItemEntrada(mix.Id, 1000), new ItemEntrada(caixa.Id, 1)]), Json);
        return (await resp.Content.ReadFromJsonAsync<ReceitaDto>(Json))!;
    }

    private async Task<VendaDto> Vender(int receitaId, decimal qtd, decimal? valor, DateOnly data)
    {
        var resp = await _http.PostAsJsonAsync("/api/vendas", new RegistrarVenda(receitaId, qtd, valor, data), Json);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return (await resp.Content.ReadFromJsonAsync<VendaDto>(Json))!;
    }

    [Fact]
    public async Task Resumo_do_mes_soma_faturamento_e_lucro_e_aponta_descontos()
    {
        var bolo = await CriarBolo("Bolo das vendas");
        await Vender(bolo.Id, 20, null, new DateOnly(2030, 3, 5));  // 154,50 − 92,70 = 61,80
        await Vender(bolo.Id, 5, 35m, new DateOnly(2030, 3, 20));   // 35,00 − 23,18 = 11,82 (sugerido 38,63)
        await Vender(bolo.Id, 20, null, new DateOnly(2030, 4, 1));  // outro mês

        var mes = await _http.GetFromJsonAsync<VendasDoMesDto>("/api/vendas?mes=2030-03", Json);

        Assert.Equal(2, mes!.Vendas.Count);
        Assert.Equal(new DateOnly(2030, 3, 20), mes.Vendas[0].Data); // mais recente primeiro
        var r = mes.Resumo;
        Assert.Equal(189.50m, r.Faturamento);
        Assert.Equal(73.62m, r.Lucro);
        Assert.Equal(Math.Round(73.62m / 189.50m, 4), r.LucroMedio);
        Assert.Equal(1, r.VendasAbaixoDoSugerido);
        Assert.Equal(3.63m, r.DeixouDeGanhar);
        Assert.Equal(25m, Assert.Single(r.PorReceita).Quantidade);
    }

    [Fact]
    public async Task Venda_antiga_nao_muda_quando_o_insumo_sobe_nem_quando_a_receita_e_apagada()
    {
        var bolo = await CriarBolo("Bolo histórico");
        var venda = await Vender(bolo.Id, 20, null, new DateOnly(2030, 5, 10));

        var mix = bolo.Itens.First(i => i.Tipo == TipoInsumo.Ingrediente);
        await _http.PutAsJsonAsync($"/api/insumos/{mix.InsumoId}",
            new SalvarInsumo(mix.NomeInsumo, TipoInsumo.Ingrediente, 1000, UnidadeMedida.Grama, 90m), Json);
        (await _http.DeleteAsync($"/api/receitas/{bolo.Id}")).EnsureSuccessStatusCode();

        var mes = await _http.GetFromJsonAsync<VendasDoMesDto>("/api/vendas?mes=2030-05", Json);
        var guardada = Assert.Single(mes!.Vendas, v => v.Id == venda.Id);
        Assert.Equal(92.70m, guardada.Custo);
        Assert.Equal(61.80m, guardada.Lucro);
        Assert.Equal("Bolo histórico", guardada.NomeReceita);
        Assert.Null(guardada.ReceitaId);
    }

    [Fact]
    public async Task Venda_invalida_e_rejeitada_e_venda_pode_ser_apagada()
    {
        var bolo = await CriarBolo("Bolo apagável");
        Assert.Equal(HttpStatusCode.BadRequest,
            (await _http.PostAsJsonAsync("/api/vendas", new RegistrarVenda(bolo.Id, 0, null, null), Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest,
            (await _http.PostAsJsonAsync("/api/vendas", new RegistrarVenda(999999, 1, null, null), Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await _http.GetAsync("/api/vendas?mes=março")).StatusCode);

        var venda = await Vender(bolo.Id, 1, null, new DateOnly(2030, 6, 1));
        Assert.Equal(HttpStatusCode.NoContent, (await _http.DeleteAsync($"/api/vendas/{venda.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _http.DeleteAsync($"/api/vendas/{venda.Id}")).StatusCode);
    }
}
