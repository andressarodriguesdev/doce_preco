using Precificacao.Api.Domain;
using Precificacao.Api.Services;

namespace Precificacao.Tests;

public class CalculadoraPrecoTests
{
    // Mesmo exemplo do design aprovado: bolo de brigadeiro, 20 fatias.
    private static (Receita receita, Configuracao config) BoloDeBrigadeiro()
    {
        var ingrediente = new Insumo { Nome = "Mix de ingredientes", Tipo = TipoInsumo.Ingrediente, QuantidadeEmbalagem = 1000, Unidade = UnidadeMedida.Grama, PrecoEmbalagem = 48.20m };
        var caixa = new Insumo { Nome = "Caixa para bolo", Tipo = TipoInsumo.Embalagem, QuantidadeEmbalagem = 1, Unidade = UnidadeMedida.Unidade, PrecoEmbalagem = 6.50m };

        var receita = new Receita
        {
            Nome = "Bolo de brigadeiro",
            Rendimento = 20,
            TempoPreparoHoras = 2,
            MargemPropria = 0.40m,
            Itens =
            {
                new ItemReceita { Insumo = ingrediente, Quantidade = 1000 },
                new ItemReceita { Insumo = caixa, Quantidade = 1 },
            },
        };

        // R$ 15/h de mão de obra; R$ 640 de custos fixos em 160 h = R$ 4/h.
        var config = new Configuracao { ValorHoraTrabalho = 15, CustosFixosMensais = 640, HorasTrabalhadasMes = 160, MetaMargem = 0.5m };
        return (receita, config);
    }

    [Fact]
    public void Receita_sem_margem_propria_usa_a_meta_do_perfil()
    {
        var (receita, config) = BoloDeBrigadeiro();
        receita.MargemPropria = null; // meta do perfil: 50%

        var r = CalculadoraPreco.Calcular(receita, config);

        Assert.Equal(0.5m, r.Margem);
        Assert.Equal(185.40m, r.PrecoSugerido); // 92,70 ÷ 0,5

        config.MetaMargem = 0.20m; // mudou a meta: o preço acompanha
        Assert.Equal(115.88m, CalculadoraPreco.Calcular(receita, config).PrecoSugerido); // 92,70 ÷ 0,8 = 115,875
    }

    [Fact]
    public void Margem_propria_nao_muda_quando_a_meta_muda()
    {
        var (receita, config) = BoloDeBrigadeiro(); // margem própria de 40%
        config.MetaMargem = 0.20m;

        var r = CalculadoraPreco.Calcular(receita, config);

        Assert.Equal(0.40m, r.Margem);
        Assert.Equal(154.50m, r.PrecoSugerido);
    }

    [Fact]
    public void Separa_os_custos_por_tipo()
    {
        var (receita, config) = BoloDeBrigadeiro();

        var r = CalculadoraPreco.Calcular(receita, config);

        Assert.Equal(48.20m, r.CustoIngredientes);
        Assert.Equal(6.50m, r.CustoEmbalagens);
        Assert.Equal(30.00m, r.CustoMaoDeObra);
        Assert.Equal(8.00m, r.CustosFixos);
        Assert.Equal(92.70m, r.CustoTotal);
    }

    [Fact]
    public void Preco_sugerido_aplica_margem_sobre_o_preco_de_venda()
    {
        var (receita, config) = BoloDeBrigadeiro();

        var r = CalculadoraPreco.Calcular(receita, config);

        Assert.Equal(0.40m, r.Margem);
        Assert.Equal(154.50m, r.PrecoSugerido);
        Assert.Equal(7.73m, r.PrecoPorUnidade);
        Assert.Equal(61.80m, r.Lucro);
    }

    [Fact]
    public void Margem_informada_substitui_a_margem_da_receita()
    {
        var (receita, config) = BoloDeBrigadeiro();

        var r = CalculadoraPreco.Calcular(receita, config, margem: 0.50m);

        Assert.Equal(185.40m, r.PrecoSugerido);
    }

    [Fact]
    public void Custo_do_ingrediente_e_proporcional_a_quantidade_usada()
    {
        var leite = new Insumo { Nome = "Leite condensado", Tipo = TipoInsumo.Ingrediente, QuantidadeEmbalagem = 395, Unidade = UnidadeMedida.Grama, PrecoEmbalagem = 7.90m };
        var receita = new Receita { Nome = "Brigadeiro", Rendimento = 1, Itens = { new ItemReceita { Insumo = leite, Quantidade = 79 } } };

        var r = CalculadoraPreco.Calcular(receita, new Configuracao(), margem: 0);

        Assert.Equal(1.58m, r.CustoIngredientes);
    }

    [Fact]
    public void Modo_parcial_cobra_so_ingredientes_e_embalagens()
    {
        var (receita, config) = BoloDeBrigadeiro();
        config.Modo = ModoPrecificacao.Parcial;

        var r = CalculadoraPreco.Calcular(receita, config);

        // 48,20 + 6,50 = 54,70 → 54,70 ÷ 0,6 = 91,17
        Assert.Equal(ModoPrecificacao.Parcial, r.Modo);
        Assert.Equal(54.70m, r.CustoTotal);
        Assert.Equal(91.17m, r.PrecoSugerido);
        Assert.Equal(4.56m, r.PrecoPorUnidade);
        Assert.Equal(36.47m, r.Lucro);
        // Continuam calculadas para o app mostrar o que ficou de fora.
        Assert.Equal(30m, r.CustoMaoDeObra);
        Assert.Equal(8m, r.CustosFixos);
    }

    [Fact]
    public void Modo_informado_na_chamada_vale_mais_que_o_da_configuracao()
    {
        var (receita, config) = BoloDeBrigadeiro();
        config.Modo = ModoPrecificacao.Parcial;

        var r = CalculadoraPreco.Calcular(receita, config, modo: ModoPrecificacao.Completa);

        Assert.Equal(ModoPrecificacao.Completa, r.Modo);
        Assert.Equal(92.70m, r.CustoTotal);
        Assert.Equal(154.50m, r.PrecoSugerido);
    }

    [Fact]
    public void Preco_parte_do_custo_total_arredondado()
    {
        // 1/3 de R$ 10 = R$ 3,3333… → custo exibido R$ 3,33 → 3,33 ÷ 0,6 = 5,55 (e não 5,56).
        var po = new Insumo { Nome = "Cacau em pó", Tipo = TipoInsumo.Ingrediente, QuantidadeEmbalagem = 3, Unidade = UnidadeMedida.Grama, PrecoEmbalagem = 10m };
        var receita = new Receita { Nome = "Teste", Rendimento = 1, Itens = { new ItemReceita { Insumo = po, Quantidade = 1 } } };

        var r = CalculadoraPreco.Calcular(receita, new Configuracao(), margem: 0.40m);

        Assert.Equal(3.33m, r.CustoTotal);
        Assert.Equal(5.55m, r.PrecoSugerido);
        Assert.Equal(2.22m, r.Lucro);
    }

    [Fact]
    public void Sem_horas_no_mes_nao_ha_rateio_de_custos_fixos()
    {
        var (receita, config) = BoloDeBrigadeiro();
        config.HorasTrabalhadasMes = 0;

        var r = CalculadoraPreco.Calcular(receita, config);

        Assert.Equal(0m, r.CustosFixos);
    }

    [Theory]
    [InlineData(-0.1)]
    [InlineData(0.96)]
    [InlineData(1)]
    public void Margem_fora_da_faixa_e_rejeitada(double margem)
    {
        var (receita, config) = BoloDeBrigadeiro();

        Assert.Throws<ArgumentOutOfRangeException>(() => CalculadoraPreco.Calcular(receita, config, (decimal)margem));
    }

    [Fact]
    public void Rendimento_zero_e_rejeitado()
    {
        var (receita, config) = BoloDeBrigadeiro();
        receita.Rendimento = 0;

        Assert.Throws<ArgumentOutOfRangeException>(() => CalculadoraPreco.Calcular(receita, config));
    }

    [Fact]
    public void Insumo_guarda_variacao_quando_o_preco_muda()
    {
        var chocolate = new Insumo { Nome = "Chocolate", QuantidadeEmbalagem = 1000, PrecoEmbalagem = 49m };

        chocolate.AtualizarPreco(54.88m);

        Assert.Equal(49m, chocolate.PrecoAnterior);
        Assert.Equal(0.12m, chocolate.VariacaoPreco);
        Assert.Equal(0.05488m, chocolate.CustoPorUnidade);
    }
}
