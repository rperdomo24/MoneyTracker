using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Transaction;
using MoneyTracker.Domain.Interfaces;
using MoneyTracker.Infrastructure.Jobs;
using MoneyTracker.Infrastructure.Persistence;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class PendingRecurringNotificationTests
    {
        [Fact]
        public async Task OnlyAnOverdueActiveChargeIsNotified()
        {
            var tenant = new Mock<ITenantContext>();
            tenant.SetupGet(t => t.TenantId).Returns(Guid.NewGuid());
            var name = Guid.NewGuid().ToString();
            await using var provider = new ServiceCollection()
                .AddSingleton(tenant.Object)
                .AddDbContext<MoneyTrackerDbContext>(o => o.UseInMemoryDatabase(name))
                .BuildServiceProvider();
            var today = new DateTime(2026, 12, 23, 9, 0, 0);
            using (var scope = provider.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
                RecurringTransaction Item(string item, int day, RecurringStatus status = RecurringStatus.Active) =>
                    new() { Name = item, Amount = -9.99m, Status = status, NextDate = new DateTime(2026, 12, day, 12, 0, 0, DateTimeKind.Utc) };
                db.AddRange(Item("late", 21), Item("today", 23), Item("paused", 20, RecurringStatus.Paused));
                await db.SaveChangesAsync();
            }
            var sent = new List<AppNotification>();
            var notifications = new Mock<INotificationRepository>();
            notifications.Setup(x => x.AddAsync(It.IsAny<AppNotification>())).Callback((AppNotification n) => sent.Add(n));
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(today);
            var job = new NotificationGeneratorJob(provider.GetRequiredService<IServiceScopeFactory>(), notifications.Object,
                Mock.Of<IEmailSenderService>(), Mock.Of<IEmailTemplateRenderer>(), null!, tz.Object,
                Options.Create(new ApplicationSettings()), Mock.Of<ILogger<NotificationGeneratorJob>>());

            await job.ExecuteAsync();

            var pending = Assert.Single(sent);
            Assert.Equal("Cobro pendiente: late", pending.Title);
            Assert.Equal("/recurring", pending.Link);
        }
    }
}
