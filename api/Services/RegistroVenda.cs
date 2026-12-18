using Precificacao.Api.Domain;

namespace Precificacao.Api.Services;

public static class RegistroVenda
{
    /// <summary>
    /// Monta a venda com o custo e o preço sugerido de hoje, proporcionais à quantidade vendida.
    /// Sem valor informado, considera que ela cobrou o preço sugerido.
    /// </summary>
    public static Venda Criar(Receita receita, Configuracao config, decimal quantidade, decimal? valorRecebido, DateOnly data)
    {
        if (quantidade <= 0)
            throw new ArgumentOutOfRangeException(nameof(quantidade), quantidade, "A quantidade deve ser maior que zero.");

        var p = CalculadoraPreco.Calcular(receita, config);
        var fracao = quantidade / receita.Rendimento;
        var sugerido = Arredondar(p.PrecoSugerido * fracao);

        return new Venda
        {
            ReceitaId = receita.Id,
            NomeReceita = receita.Nome,
            UnidadeRendimento = receita.UnidadeRendimento,
            Quantidade = quantidade,
            ValorSugerido = sugerido,
            ValorRecebido = valorRecebido is { } v ? Arredondar(v) : sugerido,
            Custo = Arredondar(p.CustoTotal * fracao),
            Data = data,
        };
    }

    private static decimal Arredondar(decimal valor) => Math.Round(valor, 2, MidpointRounding.AwayFromZero);
}
