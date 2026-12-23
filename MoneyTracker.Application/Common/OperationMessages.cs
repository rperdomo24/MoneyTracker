namespace MoneyTracker.Application.Common
{
    public static class OperationMessages
    {
        public const string FeatureNotEnabled = "This feature is not enabled for your account.";
        public const string FeatureAdminOnly = "You are not allowed to manage features.";
        public const string Created = "The record was created successfully.";
        public const string Updated = "The record was updated successfully.";
        public const string Deleted = "The record was deleted successfully.";
        public const string Restored = "The record was restored successfully.";
        public const string NotFound = "The requested record was not found.";
        public const string DuplicateName = "A record with the same name already exists.";
        public const string DataRetrieved = "Data retrieved successfully.";
        public const string UnexpectedError = "An unexpected error occurred. Please try again later.";
        public const string AlreadyExists = "A record with the same name already exists.";
        public const string ValidationError = "Please fill out the form correctly.";
        public const string UpdateError = "An error occurred while updating the record.";
        public const string CategoryHasBudgets = "This category has active budgets. Remove or reassign them before deleting it.";
        public const string CategoryHasChildren = "This category has subcategories. Move or delete them before deleting it.";
        public const string CategoryHidden = "Category hidden from selection lists.";
        public const string CategoryVisible = "Category visible in selection lists.";
        public const string CategoryHideParent = "Categories with subcategories never appear in selection lists. Hide its subcategories instead.";
        public const string MerchantHidden = "Merchant hidden from selection lists.";
        public const string MerchantVisible = "Merchant visible in selection lists.";
        public const string CategoryMergeSelf = "Cannot merge a category into itself.";
        public const string CategoryMergeSystem = "System categories cannot be merged.";
        public const string CategoryDeleteSystem = "System categories cannot be deleted.";
        public const string CategoryMergeDifferentType = "Categories must be the same type to merge.";
        public const string CategoryMerged = "Category merged successfully. Its transactions, budgets and subcategories were moved to the target category.";
        public const string CategoryPartiallyMoved = "Selected transactions were moved. The source category was kept — it still has other transactions, budgets, or subcategories.";
        public const string BudgetOnParentCategory = "Cannot create a budget directly on a category that has subcategories. Budget the subcategories individually instead.";


        public const string TransferCreated = "Transfer created successfully";
        public const string TransferSameAccount = "Cannot transfer to the same account";
        public const string TransferInvalidAmount = "Amount must be greater than zero";
        public const string TransferSourceNotFound = "Source account not found";
        public const string TransferDestinationNotFound = "Destination account not found";

        public const string TransferNotValid = "This is not a valid transfer transaction";
        public const string TransferPairNotFound = "Paired transaction not found";

        public const string TransactionDuplicated = "Transaction duplicated successfully";
        public const string TransferDuplicated = "Transfer duplicated successfully";
        public const string CreditPaymentCannotDuplicate = "Credit payments cannot be duplicated";
    }
}
