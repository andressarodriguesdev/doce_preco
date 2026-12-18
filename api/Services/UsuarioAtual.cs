using System.Security.Claims;

namespace Precificacao.Api.Services;

/// <summary>A confeiteira da requisição atual, lida do token ("sub"). 0 = ninguém entrou.</summary>
public class UsuarioAtual(IHttpContextAccessor contexto)
{
    public int Id =>
        int.TryParse(contexto.HttpContext?.User.FindFirstValue("sub"), out var id) ? id : 0;
}
