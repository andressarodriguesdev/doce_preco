using Microsoft.EntityFrameworkCore;
using Precificacao.Api.Domain;
using Precificacao.Api.Services;

namespace Precificacao.Api.Data;

public class PrecificacaoDb(DbContextOptions<PrecificacaoDb> options, UsuarioAtual? usuario = null) : DbContext(options)
{
    /// <summary>Confeiteira da requisição (0 = ninguém). Os filtros abaixo só deixam ver os dados dela.</summary>
    public int UsuarioIdAtual => usuario?.Id ?? 0;

    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Insumo> Insumos => Set<Insumo>();
    public DbSet<Receita> Receitas => Set<Receita>();
    public DbSet<ItemReceita> ItensReceita => Set<ItemReceita>();
    public DbSet<Configuracao> Configuracoes => Set<Configuracao>();
    public DbSet<Venda> Vendas => Set<Venda>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Usuario>(e =>
        {
            e.Property(u => u.Nome).HasMaxLength(80).IsRequired();
            e.Property(u => u.Email).HasMaxLength(200).IsRequired();
            e.HasIndex(u => u.Email).IsUnique();
        });

        // Cada confeiteira só enxerga o que é dela, em toda consulta, inclusive buscas por id.
        b.Entity<Insumo>().HasQueryFilter(x => x.UsuarioId == UsuarioIdAtual);
        b.Entity<Receita>().HasQueryFilter(x => x.UsuarioId == UsuarioIdAtual);
        b.Entity<ItemReceita>().HasQueryFilter(x => x.Insumo.UsuarioId == UsuarioIdAtual);
        b.Entity<Venda>().HasQueryFilter(x => x.UsuarioId == UsuarioIdAtual);
        b.Entity<Configuracao>().HasQueryFilter(x => x.UsuarioId == UsuarioIdAtual);
        b.Entity<Insumo>().HasOne<Usuario>().WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Receita>().HasOne<Usuario>().WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Venda>().HasOne<Usuario>().WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Configuracao>().HasOne<Usuario>().WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Configuracao>().HasIndex(x => x.UsuarioId).IsUnique();

        b.Entity<Insumo>(e =>
        {
            e.Property(i => i.Nome).HasMaxLength(120).IsRequired();
            e.Property(i => i.Tipo).HasConversion<string>();
            e.Property(i => i.Unidade).HasConversion<string>();
            e.Ignore(i => i.CustoPorUnidade);
            e.Ignore(i => i.VariacaoPreco);
        });

        b.Entity<Receita>(e =>
        {
            e.Property(r => r.Nome).HasMaxLength(120).IsRequired();
            e.Property(r => r.Categoria).HasMaxLength(60);
            e.Property(r => r.UnidadeRendimento).HasMaxLength(30);
            e.HasMany(r => r.Itens).WithOne().HasForeignKey(i => i.ReceitaId).OnDelete(DeleteBehavior.Cascade);
        });

        // Insumo em uso não pode sumir: a API responde 409 antes de chegar aqui.
        b.Entity<ItemReceita>().HasOne(i => i.Insumo).WithMany().HasForeignKey(i => i.InsumoId).OnDelete(DeleteBehavior.Restrict);

        b.Entity<Venda>(e =>
        {
            e.Property(v => v.NomeReceita).HasMaxLength(120).IsRequired();
            e.Property(v => v.UnidadeRendimento).HasMaxLength(30).IsRequired();
            e.Ignore(v => v.Lucro);
            e.HasIndex(v => v.Data);
            // Apagar a receita não apaga o histórico de vendas.
            e.HasOne<Receita>().WithMany().HasForeignKey(v => v.ReceitaId).OnDelete(DeleteBehavior.SetNull);
        });

        b.Entity<Configuracao>(e =>
        {
            e.Ignore(c => c.CustoFixoPorHora);
            e.Property(c => c.Modo).HasConversion<string>();
        });
    }

    /// <summary>
    /// EnsureCreated não altera tabelas que já existem. Enquanto o projeto não usa migrations,
    /// colunas novas entram aqui, de forma idempotente, sem apagar dados.
    /// </summary>
    public Task AtualizarEsquemaAsync() => Database.ExecuteSqlRawAsync(
        """
        ALTER TABLE "Configuracoes" ADD COLUMN IF NOT EXISTS "Modo" text NOT NULL DEFAULT 'Completa';

        -- A margem da receita deixou de ser obrigatória: vazia = segue a meta do perfil.
        -- Receitas antigas tinham 40% gravado por padrão; as que estavam iguais à meta passam a segui-la.
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM information_schema.columns
                       WHERE table_name = 'Receitas' AND column_name = 'MargemDesejada') THEN
                ALTER TABLE "Receitas" RENAME COLUMN "MargemDesejada" TO "MargemPropria";
                ALTER TABLE "Receitas" ALTER COLUMN "MargemPropria" DROP NOT NULL;
                UPDATE "Receitas" SET "MargemPropria" = NULL
                 WHERE "MargemPropria" = 0.40
                    OR "MargemPropria" = (SELECT "MetaMargem" FROM "Configuracoes" WHERE "Id" = 1);
            END IF;
        END $$;

        -- Registro de vendas (mesmo formato que o EF cria num banco novo).
        CREATE TABLE IF NOT EXISTS "Vendas" (
            "Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "ReceitaId" integer NULL REFERENCES "Receitas" ("Id") ON DELETE SET NULL,
            "NomeReceita" character varying(120) NOT NULL,
            "UnidadeRendimento" character varying(30) NOT NULL,
            "Quantidade" numeric NOT NULL,
            "ValorRecebido" numeric NOT NULL,
            "ValorSugerido" numeric NOT NULL,
            "Custo" numeric NOT NULL,
            "Data" date NOT NULL,
            "CriadoEm" timestamp with time zone NOT NULL
        );
        CREATE INDEX IF NOT EXISTS "IX_Vendas_Data" ON "Vendas" ("Data");
        CREATE INDEX IF NOT EXISTS "IX_Vendas_ReceitaId" ON "Vendas" ("ReceitaId");

        -- Contas: cada confeiteira com os próprios dados.
        CREATE TABLE IF NOT EXISTS "Usuarios" (
            "Id" integer GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
            "Nome" character varying(80) NOT NULL,
            "Email" character varying(200) NOT NULL,
            "SenhaHash" text NOT NULL,
            "CriadoEm" timestamp with time zone NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Usuarios_Email" ON "Usuarios" ("Email");
        ALTER TABLE "Insumos" ADD COLUMN IF NOT EXISTS "UsuarioId" integer NULL REFERENCES "Usuarios" ("Id") ON DELETE CASCADE;
        ALTER TABLE "Receitas" ADD COLUMN IF NOT EXISTS "UsuarioId" integer NULL REFERENCES "Usuarios" ("Id") ON DELETE CASCADE;
        ALTER TABLE "Vendas" ADD COLUMN IF NOT EXISTS "UsuarioId" integer NULL REFERENCES "Usuarios" ("Id") ON DELETE CASCADE;
        ALTER TABLE "Configuracoes" ADD COLUMN IF NOT EXISTS "UsuarioId" integer NULL REFERENCES "Usuarios" ("Id") ON DELETE CASCADE;
        CREATE INDEX IF NOT EXISTS "IX_Insumos_UsuarioId" ON "Insumos" ("UsuarioId");
        CREATE INDEX IF NOT EXISTS "IX_Receitas_UsuarioId" ON "Receitas" ("UsuarioId");
        CREATE INDEX IF NOT EXISTS "IX_Vendas_UsuarioId" ON "Vendas" ("UsuarioId");
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Configuracoes_UsuarioId" ON "Configuracoes" ("UsuarioId");

        -- A configuração antiga foi gravada com Id = 1 fixo; acerta a sequência para as próximas.
        SELECT setval(pg_get_serial_sequence('"Configuracoes"', 'Id'), GREATEST((SELECT COALESCE(MAX("Id"), 0) FROM "Configuracoes"), 1));
        """);

    /// <summary>Todo registro novo fica com a confeiteira da requisição.</summary>
    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        foreach (var entrada in ChangeTracker.Entries<IDaConfeiteira>())
            if (entrada.State == EntityState.Added && entrada.Entity.UsuarioId is null && UsuarioIdAtual > 0)
                entrada.Entity.UsuarioId = UsuarioIdAtual;
        return base.SaveChangesAsync(cancellationToken);
    }

    public async Task<Configuracao> ObterConfiguracaoAsync()
    {
        var config = await Configuracoes.FirstOrDefaultAsync();
        if (config is not null) return config;
        config = new Configuracao();
        Configuracoes.Add(config);
        await SaveChangesAsync();
        return config;
    }

    public Task<Receita?> ObterReceitaAsync(int id) =>
        Receitas.Include(r => r.Itens).ThenInclude(i => i.Insumo).FirstOrDefaultAsync(r => r.Id == id);
}
