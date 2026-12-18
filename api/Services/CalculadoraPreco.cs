using Precificacao.Api.Domain;

namespace Precificacao.Api.Services;

/// <summary>
/// Mão de obra e contas fixas vêm sempre calculadas, para o app mostrar quanto seriam;
/// só entram no custo total (e no preço) no modo completo.
/// </summary>
public record ResultadoPrecificacao(
    ModoPrecificacao Modo,
    decimal CustoIngredientes,
    decimal CustoEmbalagens,
    decimal CustoMaoDeObra,
    decimal CustosFixos,
    decimal CustoTotal,
    decimal Margem,
    decimal PrecoSugerido,
    decimal PrecoPorUnidade,
    decimal Lucro);

public static class CalculadoraPreco
{
    public const decimal MargemMaxima = 0.95m;

    /// <summary>
    /// Preço = custo total ÷ (1 − margem), ou seja, a margem é a fatia do preço de venda que vira lucro.
    /// </summary>
    public static ResultadoPrecificacao Calcular(
        Receita receita, Configuracao config, decimal? margem = null, ModoPrecificacao? modo = null)
    {
        // Margem simulada > margem própria da receita > meta do perfil.
        var m = margem ?? receita.MargemEfetiva(config);
        var modoUsado = modo ?? config.Modo;
        if (m < 0 || m > MargemMaxima)
            throw new ArgumentOutOfRangeException(nameof(margem), m, $"A margem deve ficar entre 0% e {MargemMaxima:P0}.");
        if (receita.Rendimento <= 0)
            throw new ArgumentOutOfRangeException(nameof(receita), receita.Rendimento, "O rendimento deve ser maior que zero.");

        decimal CustoDe(TipoInsumo tipo) => receita.Itens
            .Where(i => i.Insumo.Tipo == tipo)
            .Sum(i => i.Quantidade * i.Insumo.CustoPorUnidade);

        var ingredientes = CustoDe(TipoInsumo.Ingrediente);
        var embalagens = CustoDe(TipoInsumo.Embalagem);
        var maoDeObra = receita.TempoPreparoHoras * config.ValorHoraTrabalho;
        var fixos = receita.TempoPreparoHoras * config.CustoFixoPorHora;
        // O preço parte do custo total já arredondado, o mesmo valor que aparece na tela,
        // para que custo ÷ (1 − margem) feito à mão (ou no app) dê exatamente o preço sugerido.
        var cobrados = ingredientes + embalagens;
        if (modoUsado == ModoPrecificacao.Completa) cobrados += maoDeObra + fixos;
        var total = Arredondar(cobrados);
        var preco = Arredondar(total / (1 - m));

        return new ResultadoPrecificacao(
            modoUsado,
            Arredondar(ingredientes),
            Arredondar(embalagens),
            Arredondar(maoDeObra),
            Arredondar(fixos),
            total,
            m,
            preco,
            Arredondar(preco / receita.Rendimento),
            Arredondar(preco - total));
    }

    private static decimal Arredondar(decimal valor) => Math.Round(valor, 2, MidpointRounding.AwayFromZero);
}
