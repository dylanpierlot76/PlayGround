#include "RivesGameInstanceSubsystem.h"

#include "Containers/Ticker.h"
#include "Kismet/GameplayStatics.h"
#include "RivesRules.h"
#include "RivesSaveGame.h"

namespace RivesSave
{
    constexpr int32 CurrentVersion = 1;
    constexpr float AutoSaveIntervalSeconds = 120.0f;
}

void URivesGameInstanceSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
    Super::Initialize(Collection);

    const FString SlotName = MakeSlotName(ActiveSlot);
    const bool bSaveExists = UGameplayStatics::DoesSaveGameExist(SlotName, 0);
    const bool bLoadedSave = bSaveExists && LoadSlot(ActiveSlot);

    if (!bLoadedSave)
    {
        EnsureDefaultIdentifiers();

        if (!bSaveExists)
        {
            SaveSlot(ActiveSlot, TEXT("Nouvelle partie"));
        }
        else
        {
            // Never overwrite an unreadable or unsupported save silently.
            UE_LOG(LogTemp, Warning, TEXT("Sauvegarde Rives illisible dans %s : nouvelle partie en mémoire sans écrasement immédiat."), *SlotName);
            bDirty = false;
        }
    }

    AutoSaveTickerHandle = FTSTicker::GetCoreTicker().AddTicker(
        FTickerDelegate::CreateUObject(this, &URivesGameInstanceSubsystem::HandleAutoSave),
        RivesSave::AutoSaveIntervalSeconds);
}

void URivesGameInstanceSubsystem::Deinitialize()
{
    if (AutoSaveTickerHandle.IsValid())
    {
        FTSTicker::GetCoreTicker().RemoveTicker(AutoSaveTickerHandle);
        AutoSaveTickerHandle.Reset();
    }

    SaveActiveSlot();
    Super::Deinitialize();
}

bool URivesGameInstanceSubsystem::HandleAutoSave(float)
{
    SaveActiveSlot();
    return true;
}

bool URivesGameInstanceSubsystem::CreateCharacter(const FString& FirstName, const FString& LastName, const int32 Age, const ERivesSex Sex)
{
    const FString CleanFirstName = FirstName.TrimStartAndEnd();
    const FString CleanLastName = LastName.TrimStartAndEnd();
    if (CleanFirstName.IsEmpty() || CleanLastName.IsEmpty() || !FRivesRules::IsValidAge(Age) || !FRivesRules::IsValidSex(Sex))
    {
        return false;
    }

    Character.FirstName = CleanFirstName.Left(FRivesRules::MaxNameLength);
    Character.LastName = CleanLastName.Left(FRivesRules::MaxNameLength);
    Character.Age = Age;
    Character.Sex = Sex;
    Character.IdentityNumber = FString::Printf(TEXT("RIV-%08d"), FMath::RandRange(0, 99999999));
    bCharacterCreated = true;
    BroadcastStateChanged();
    SaveActiveSlot();
    return true;
}

bool URivesGameInstanceSubsystem::SetNeed(const ERivesNeedType Need, const float Value)
{
    if (!FMath::IsFinite(Value))
    {
        return false;
    }

    float* Target = nullptr;
    switch (Need)
    {
    case ERivesNeedType::Faim: Target = &Needs.Hunger; break;
    case ERivesNeedType::Soif: Target = &Needs.Thirst; break;
    case ERivesNeedType::Energie: Target = &Needs.Energy; break;
    case ERivesNeedType::Hygiene: Target = &Needs.Hygiene; break;
    case ERivesNeedType::Sante: Target = &Needs.Health; break;
    default: return false;
    }

    const float ClampedValue = FMath::Clamp(Value, 0.0f, 100.0f);
    if (FMath::IsNearlyEqual(*Target, ClampedValue))
    {
        return true;
    }

    *Target = ClampedValue;
    BroadcastStateChanged();
    return true;
}

bool URivesGameInstanceSubsystem::DepositCash(const int64 AmountCents)
{
    if (AmountCents <= 0 || AmountCents > CashCents || AmountCents > MAX_int64 - BankCents)
    {
        return false;
    }

    CashCents -= AmountCents;
    BankCents += AmountCents;
    RecordTransaction(TEXT("Dépôt d'espèces"), AmountCents);
    BroadcastStateChanged();
    SaveActiveSlot();
    return true;
}

bool URivesGameInstanceSubsystem::WithdrawCash(const int64 AmountCents)
{
    if (AmountCents <= 0 || AmountCents > BankCents || AmountCents > MAX_int64 - CashCents)
    {
        return false;
    }

    BankCents -= AmountCents;
    CashCents += AmountCents;
    RecordTransaction(TEXT("Retrait d'espèces"), -AmountCents);
    BroadcastStateChanged();
    SaveActiveSlot();
    return true;
}

bool URivesGameInstanceSubsystem::CreditSalary(const int64 AmountCents, const FString& JobLabel)
{
    if (AmountCents <= 0 || AmountCents > MAX_int64 - BankCents)
    {
        return false;
    }

    const FString CleanLabel = JobLabel.TrimStartAndEnd();
    const FString DisplayLabel = CleanLabel.IsEmpty()
        ? TEXT("Salaire")
        : FString::Printf(TEXT("Salaire — %s"), *CleanLabel.Left(FRivesRules::MaxJobLabelLength));
    BankCents += AmountCents;
    RecordTransaction(DisplayLabel, AmountCents);
    BroadcastStateChanged();
    SaveActiveSlot();
    return true;
}

bool URivesGameInstanceSubsystem::SaveSlot(const int32 SlotIndex, const FString& FriendlyName)
{
    if (!IsValidSlot(SlotIndex))
    {
        return false;
    }

    URivesSaveGame* SaveData = Cast<URivesSaveGame>(UGameplayStatics::CreateSaveGameObject(URivesSaveGame::StaticClass()));
    if (!SaveData)
    {
        return false;
    }

    SaveData->SaveVersion = RivesSave::CurrentVersion;
    SaveData->SavedAt = FDateTime::UtcNow();
    SaveData->bCharacterCreated = bCharacterCreated;
    SaveData->Character = Character;
    SaveData->Needs = Needs;
    SaveData->CashCents = CashCents;
    SaveData->BankCents = BankCents;
    SaveData->AccountNumber = AccountNumber;
    SaveData->Transactions = Transactions;
    SaveData->CurrentJobId = CurrentJobId;
    SaveData->CareerExperience = CareerExperience;

    const FString SlotName = MakeSlotName(SlotIndex);
    const bool bSaved = UGameplayStatics::SaveGameToSlot(SaveData, SlotName, 0);
    if (bSaved)
    {
        ActiveSlot = SlotIndex;
        bDirty = false;
        UE_LOG(LogTemp, Log, TEXT("Sauvegarde Rives effectuée : %s (%s)"), *SlotName, *FriendlyName);
        NotifyStateChanged();
    }
    else
    {
        UE_LOG(LogTemp, Error, TEXT("Échec de la sauvegarde Rives : %s"), *SlotName);
    }
    return bSaved;
}

bool URivesGameInstanceSubsystem::LoadSlot(const int32 SlotIndex)
{
    if (!IsValidSlot(SlotIndex) || !UGameplayStatics::DoesSaveGameExist(MakeSlotName(SlotIndex), 0))
    {
        return false;
    }

    USaveGame* LoadedObject = UGameplayStatics::LoadGameFromSlot(MakeSlotName(SlotIndex), 0);
    const URivesSaveGame* SaveData = Cast<URivesSaveGame>(LoadedObject);
    if (!SaveData || !ApplySaveData(SaveData))
    {
        UE_LOG(LogTemp, Error, TEXT("Sauvegarde Rives invalide ou version non prise en charge : emplacement %d"), SlotIndex);
        return false;
    }

    ActiveSlot = SlotIndex;
    bDirty = false;
    NotifyStateChanged();
    return true;
}

void URivesGameInstanceSubsystem::SaveActiveSlot()
{
    if (bDirty)
    {
        SaveSlot(ActiveSlot, TEXT("Sauvegarde automatique"));
    }
}

bool URivesGameInstanceSubsystem::DoesSlotExist(const int32 SlotIndex) const
{
    return IsValidSlot(SlotIndex) && UGameplayStatics::DoesSaveGameExist(MakeSlotName(SlotIndex), 0);
}

bool URivesGameInstanceSubsystem::IsValidSlot(const int32 SlotIndex) const
{
    return FRivesRules::IsValidSlot(SlotIndex);
}

FString URivesGameInstanceSubsystem::MakeSlotName(const int32 SlotIndex) const
{
    return FRivesRules::MakeSlotName(SlotIndex);
}

void URivesGameInstanceSubsystem::EnsureDefaultIdentifiers()
{
    if (Character.IdentityNumber.IsEmpty())
    {
        Character.IdentityNumber = FString::Printf(TEXT("RIV-%08d"), FMath::RandRange(0, 99999999));
    }
    if (AccountNumber.IsEmpty())
    {
        AccountNumber = FString::Printf(TEXT("RIVES-%04d-%04d-%04d"),
            FMath::RandRange(0, 9999), FMath::RandRange(0, 9999), FMath::RandRange(0, 9999));
    }
}

void URivesGameInstanceSubsystem::RecordTransaction(const FString& Label, const int64 AmountCents)
{
    FRivesTransaction Transaction;
    Transaction.Date = FDateTime::UtcNow();
    Transaction.Label = Label;
    Transaction.AmountCents = AmountCents;
    Transaction.BalanceAfterCents = BankCents;
    Transactions.Insert(Transaction, 0);
    if (Transactions.Num() > FRivesRules::MaxTransactions)
    {
        Transactions.SetNum(FRivesRules::MaxTransactions);
    }
    bDirty = true;
}

void URivesGameInstanceSubsystem::BroadcastStateChanged()
{
    bDirty = true;
    OnStateChanged.Broadcast();
}

void URivesGameInstanceSubsystem::NotifyStateChanged()
{
    OnStateChanged.Broadcast();
}

bool URivesGameInstanceSubsystem::ApplySaveData(const URivesSaveGame* SaveData)
{
    if (!SaveData || SaveData->SaveVersion != RivesSave::CurrentVersion || SaveData->CashCents < 0 || SaveData->BankCents < 0)
    {
        return false;
    }

    // Validate and sanitize into locals first so a rejected save never leaves partial state.
    FRivesCharacterProfile LoadedCharacter = SaveData->Character;
    FRivesNeeds LoadedNeeds = SaveData->Needs;
    TArray<FRivesTransaction> LoadedTransactions = SaveData->Transactions;
    FString LoadedAccountNumber = SaveData->AccountNumber.TrimStartAndEnd();
    FString LoadedJobId = SaveData->CurrentJobId.TrimStartAndEnd();
    const int32 LoadedCareerExperience = FMath::Max(0, SaveData->CareerExperience);
    bool bLoadedCharacterCreated = SaveData->bCharacterCreated;

    const FRivesNeeds DefaultNeeds;
    LoadedNeeds.Hunger = FRivesRules::SanitizeNeed(LoadedNeeds.Hunger, DefaultNeeds.Hunger);
    LoadedNeeds.Thirst = FRivesRules::SanitizeNeed(LoadedNeeds.Thirst, DefaultNeeds.Thirst);
    LoadedNeeds.Energy = FRivesRules::SanitizeNeed(LoadedNeeds.Energy, DefaultNeeds.Energy);
    LoadedNeeds.Hygiene = FRivesRules::SanitizeNeed(LoadedNeeds.Hygiene, DefaultNeeds.Hygiene);
    LoadedNeeds.Health = FRivesRules::SanitizeNeed(LoadedNeeds.Health, DefaultNeeds.Health);

    LoadedCharacter.FirstName = LoadedCharacter.FirstName.TrimStartAndEnd().Left(FRivesRules::MaxNameLength);
    LoadedCharacter.LastName = LoadedCharacter.LastName.TrimStartAndEnd().Left(FRivesRules::MaxNameLength);
    LoadedCharacter.Age = FMath::Clamp(LoadedCharacter.Age, FRivesRules::MinAge, FRivesRules::MaxAge);
    if (!FRivesRules::IsValidSex(LoadedCharacter.Sex))
    {
        LoadedCharacter.Sex = ERivesSex::NonRenseigne;
    }
    LoadedCharacter.Reputation = FMath::Clamp(LoadedCharacter.Reputation, -1000, 1000);
    if (LoadedCharacter.IdentityNumber.IsEmpty())
    {
        LoadedCharacter.IdentityNumber = FString::Printf(TEXT("RIV-%08d"), FMath::RandRange(0, 99999999));
    }
    if (bLoadedCharacterCreated && (LoadedCharacter.FirstName.IsEmpty() || LoadedCharacter.LastName.IsEmpty()))
    {
        bLoadedCharacterCreated = false;
    }

    if (LoadedAccountNumber.IsEmpty())
    {
        LoadedAccountNumber = FString::Printf(TEXT("RIVES-%04d-%04d-%04d"),
            FMath::RandRange(0, 9999), FMath::RandRange(0, 9999), FMath::RandRange(0, 9999));
    }

    if (LoadedTransactions.Num() > FRivesRules::MaxTransactions)
    {
        LoadedTransactions.SetNum(FRivesRules::MaxTransactions);
    }
    for (FRivesTransaction& Transaction : LoadedTransactions)
    {
        Transaction.BalanceAfterCents = FMath::Max<int64>(0, Transaction.BalanceAfterCents);
    }

    bCharacterCreated = bLoadedCharacterCreated;
    Character = LoadedCharacter;
    Needs = LoadedNeeds;
    CashCents = SaveData->CashCents;
    BankCents = SaveData->BankCents;
    AccountNumber = LoadedAccountNumber;
    Transactions = MoveTemp(LoadedTransactions);
    CurrentJobId = MoveTemp(LoadedJobId);
    CareerExperience = LoadedCareerExperience;
    return true;
}
