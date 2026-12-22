using Microsoft.EntityFrameworkCore;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Infrastructure.Persistence;
using Moq;
using Xunit;

namespace MoneyTracker.Tests.Services;

public class TenantIsolationTests
{
    private static readonly Guid Mine = Guid.NewGuid();
    private static readonly Guid Theirs = Guid.NewGuid();

    private static MoneyTrackerDbContext Db(string name, Guid tenant)
    {
        var context = new Mock<ITenantContext>();
        context.SetupGet(t => t.TenantId).Returns(tenant);
        return new MoneyTrackerDbContext(new DbContextOptionsBuilder<MoneyTrackerDbContext>().UseInMemoryDatabase(name).Options, context.Object);
    }

    [Fact]
    public async Task Another_tenants_account_cannot_be_referenced_and_their_contributions_are_invisible()
    {
        var name = Guid.NewGuid().ToString();
        int accountId, contributionId;
        await using (var theirs = Db(name, Theirs))
        {
            var account = new Account { Name = "Theirs" };
            var goal = new SavingsGoal { Name = "Trip" };
            theirs.AddRange(account, goal);
            await theirs.SaveChangesAsync();
            var contribution = new SavingsContribution { GoalId = goal.Id, Amount = 1 };
            theirs.Add(contribution);
            await theirs.SaveChangesAsync();
            (accountId, contributionId) = (account.Id, contribution.Id);
        }

        await using var mine = Db(name, Mine);
        Assert.Null(await mine.Set<SavingsContribution>().FirstOrDefaultAsync(c => c.Id == contributionId));

        mine.Add(new RecurringTransaction { Name = "x", AccountId = accountId });
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => mine.SaveChangesAsync());
    }

    [Fact]
    public async Task Own_references_are_accepted()
    {
        await using var db = Db(Guid.NewGuid().ToString(), Mine);
        var account = new Account { Name = "Mine" };
        db.Add(account);
        await db.SaveChangesAsync();

        db.Add(new RecurringTransaction { Name = "x", AccountId = account.Id });
        Assert.Equal(1, await db.SaveChangesAsync());
    }
}
