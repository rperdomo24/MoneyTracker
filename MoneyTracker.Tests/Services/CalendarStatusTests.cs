using FluentAssertions;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Calendar;
using MoneyTracker.Application.DTOs.Loans;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Enums.Account;
using MoneyTracker.Domain.Enums.Calendar;
using MoneyTracker.Domain.Enums.Loans;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class CalendarStatusTests
    {
        private static CalendarService Service(List<AccountDto> accounts, List<LoanDto> loans, DateTime today)
        {
            var accountService = new Mock<IAccountService>();
            accountService.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<AccountDto>>.Ok(accounts));
            var loanService = new Mock<ILoanService>();
            loanService.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<LoanDto>>.Ok(loans));
            var recurring = new Mock<IRecurringTransactionService>();
            recurring.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<Application.DTOs.RecurringTransactions.RecurringTransactionDto>>.Fail("x"));
            var reminders = new Mock<ICalendarReminderService>();
            reminders.Setup(x => x.GetByMonthAsync(It.IsAny<int>(), It.IsAny<int>())).ReturnsAsync(OperationResult<List<CalendarReminderDto>>.Fail("x"));
            var goals = new Mock<ISavingsGoalService>();
            goals.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<Application.DTOs.Goals.SavingsGoalDto>>.Fail("x"));
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(today);
            return new CalendarService(accountService.Object, recurring.Object, loanService.Object, goals.Object, reminders.Object,
                Mock.Of<ITransactionService>(), tz.Object, Mock.Of<ILogger<CalendarService>>());
        }

        [Theory]
        // Statement covered: today's due date stays on the calendar, as paid.
        [InlineData(28, 2027, 1, -69, CalendarEventStatus.Paid)]
        // Still owed today, and owed past its day.
        [InlineData(28, 2026, 12, -69, CalendarEventStatus.Pending)]
        [InlineData(30, 2026, 12, -69, CalendarEventStatus.Overdue)]
        public async Task CardDueDay_IsAlwaysShownWithItsState(int todayDay, int nextYear, int nextMonth, int balance, CalendarEventStatus expected)
        {
            var card = new AccountDto { Id = 1, Name = "Amex", Type = AccountType.Credit, CutDay = 9, PaymentDay = 28, CurrentBalance = balance, NextPaymentDate = new DateOnly(nextYear, nextMonth, 28) };

            var events = (await Service([card], [], new DateTime(2026, 12, todayDay)).GetMonthEventsAsync(2026, 12)).Data!;

            var due = events[28].Single(e => e.Type == CalendarEventType.CreditDue);
            due.Status.Should().Be(expected);
            due.Amount.HasValue.Should().Be(expected != CalendarEventStatus.Paid);
        }

        [Fact]
        public async Task PaidInstallments_StayOnTheCalendar_AndForgivenLoansDoNot()
        {
            static LoanDto Loan(int id, LoanStatus status, bool paid) => new()
            {
                Id = id, Status = status, ContactName = "Ana",
                Installments = [new LoanInstallmentDto { InstallmentNumber = 1, DueDate = new DateTime(2026, 12, 5), IsPaid = paid, PendingAmount = paid ? 0 : 50 }]
            };

            var events = (await Service([], [Loan(1, LoanStatus.PaidOff, true), Loan(2, LoanStatus.Forgiven, false)], new DateTime(2026, 12, 28)).GetMonthEventsAsync(2026, 12)).Data!;

            events[5].Should().ContainSingle().Which.Should().Match<CalendarEventDto>(e => e.EntityId == 1 && e.Status == CalendarEventStatus.Paid && e.Amount == null);
        }
    }
}
