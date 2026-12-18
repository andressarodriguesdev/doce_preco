using Npgsql;

namespace Precificacao.Api.Data;

/// <summary>
/// Aceita a conexão do PostgreSQL nos dois formatos:
/// o do Npgsql ("Host=...;Database=...") e o de URL ("postgresql://usuario:senha@host/banco?sslmode=require"),
/// que é o que o Neon, o Render e outros serviços de nuvem mostram para copiar.
/// </summary>
public static class Conexao
{
    public static string Normalizar(string conexao)
    {
        conexao = conexao.Trim();
        if (!conexao.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !conexao.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return conexao;

        var url = new Uri(conexao);
        var usuarioSenha = url.UserInfo.Split(':', 2);
        var b = new NpgsqlConnectionStringBuilder
        {
            Host = url.Host,
            Port = url.IsDefaultPort || url.Port <= 0 ? 5432 : url.Port,
            Database = Uri.UnescapeDataString(url.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(usuarioSenha[0]),
            Password = usuarioSenha.Length > 1 ? Uri.UnescapeDataString(usuarioSenha[1]) : null,
        };

        foreach (var par in url.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var partes = par.Split('=', 2);
            var valor = partes.Length > 1 ? Uri.UnescapeDataString(partes[1]) : "";
            switch (partes[0].ToLowerInvariant())
            {
                case "sslmode":
                    b.SslMode = valor.ToLowerInvariant() switch
                    {
                        "disable" => SslMode.Disable,
                        "allow" => SslMode.Allow,
                        "prefer" => SslMode.Prefer,
                        "verify-ca" => SslMode.VerifyCA,
                        "verify-full" => SslMode.VerifyFull,
                        _ => SslMode.Require,
                    };
                    break;
                case "channel_binding":
                    b.ChannelBinding = valor.ToLowerInvariant() switch
                    {
                        "disable" => ChannelBinding.Disable,
                        "require" => ChannelBinding.Require,
                        _ => ChannelBinding.Prefer,
                    };
                    break;
            }
        }
        return b.ConnectionString;
    }
}
