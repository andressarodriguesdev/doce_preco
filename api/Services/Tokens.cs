using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Precificacao.Api.Domain;

namespace Precificacao.Api.Services;

/// <summary>
/// Emite o token que o app guarda depois do login. Assinado com a chave "Jwt:Chave"
/// (user-secrets em desenvolvimento, variável de ambiente Jwt__Chave na nuvem).
/// </summary>
public class Tokens(SymmetricSecurityKey chave)
{
    public const string Emissor = "doce-preco";

    /// <summary>Por quanto tempo a confeiteira fica conectada sem precisar entrar de novo.</summary>
    public static readonly TimeSpan Validade = TimeSpan.FromDays(30);

    public (string Token, DateTime ExpiraEm) Emitir(Usuario usuario)
    {
        var expira = DateTime.UtcNow.Add(Validade);
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Emissor,
            Audience = Emissor,
            Expires = expira,
            Subject = new ClaimsIdentity([new Claim("sub", usuario.Id.ToString())]),
            SigningCredentials = new SigningCredentials(chave, SecurityAlgorithms.HmacSha256),
        });
        return (token, expira);
    }

    public TokenValidationParameters Validacao() => new()
    {
        ValidIssuer = Emissor,
        ValidAudience = Emissor,
        IssuerSigningKey = chave,
        ValidateIssuerSigningKey = true,
        ClockSkew = TimeSpan.FromMinutes(1),
    };
}
