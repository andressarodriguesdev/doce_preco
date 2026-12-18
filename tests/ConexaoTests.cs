using Npgsql;
using Precificacao.Api.Data;

namespace Precificacao.Tests;

public class ConexaoTests
{
    [Fact]
    public void Formato_do_Npgsql_passa_sem_mudar()
    {
        const string conexao = "Host=localhost;Database=precificacao;Username=postgres;Password=x";
        Assert.Equal(conexao, Conexao.Normalizar(conexao));
    }

    [Fact]
    public void Url_do_Neon_vira_formato_do_Npgsql()
    {
        var b = new NpgsqlConnectionStringBuilder(Conexao.Normalizar(
            "postgresql://doce_owner:s3nh%40F0rte@ep-cool-name-123456-pooler.sa-east-1.aws.neon.tech/doce_preco?sslmode=require&channel_binding=require"));

        Assert.Equal("ep-cool-name-123456-pooler.sa-east-1.aws.neon.tech", b.Host);
        Assert.Equal(5432, b.Port);
        Assert.Equal("doce_preco", b.Database);
        Assert.Equal("doce_owner", b.Username);
        Assert.Equal("s3nh@F0rte", b.Password);
        Assert.Equal(SslMode.Require, b.SslMode);
        Assert.Equal(ChannelBinding.Require, b.ChannelBinding);
    }

    [Fact]
    public void Url_com_porta_e_prefixo_postgres()
    {
        var b = new NpgsqlConnectionStringBuilder(Conexao.Normalizar("postgres://u:p@banco.exemplo.com:6543/db"));

        Assert.Equal("banco.exemplo.com", b.Host);
        Assert.Equal(6543, b.Port);
        Assert.Equal("db", b.Database);
    }
}
