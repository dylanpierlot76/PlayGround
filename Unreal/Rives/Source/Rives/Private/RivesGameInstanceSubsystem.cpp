#include "RivesGameInstanceSubsystem.h"

#include "Containers/Ticker.h"
#include "Kismet/GameplayStatics.h"
#include "RivesSaveGame.h"

namespace RivesSave
{
    constexpr int32 CurrentVersion = 1;
    constexpr int32 MaxTransactions = 50;
    constexpr float AutoSaveIntervalSeconds = 120.0f;
}

void URivesGameInstanceSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
    Super::Initialize(Collection);

    const bool bLoadedSave = UGameplayStatics::DoesSaveGameExist(MakeSlotName(ActiveSlot), 0) && LoadSlot(ActiveSlot);
    if (!bLoadedSave)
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

        SaveSlot(ActiveSlot, TEXT("Sauvegarde automatique"));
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

bool URivesGameInstanceSubsystem::HandleAutoSave(float DeltaTime)
{
    SaveActiveSlot();
    return true;
}

bool URivesGameInstanceSubsystem::CreateCharacter(const FString& FirstName, const FString& LastName, const int32 Age, const ERivesSex Sex)
{
    const FString CleanFirstName = FirstName.TrimStartAndEnd();
    const FString CleanLastName = LastName.TrimStartAndEnd();
    if (CleanFirstName.IsEmpty() || CleanLastName.IsEmpty() || Age < 18 || Age > 100)
    {
        return false;
    }

    Character.FirstName = CleanFirstName.Left(32);
    Character.LastName = CleanLastName.Left(32);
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

    const float ClampedValue = FMath::Clamp(Value, 0.0f, 100.0f);
    switch (Need)
    {
    case ERivesNeedType::Faim: Needs.Hunger = ClampedValue; break;
    case ERivesNeedType::Soif: Needs.Thirst = ClampedValue; break;
    case ERivesNeedType::Energie: Needs.Energy = ClampedValue; break;
    case ERivesNeedType::Hygiene: Needs.Hygiene = ClampedValue; break;
    case ERivesNeedType::Sante: Needs.Health = ClampedValue; break;
    default: return false;
    }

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

    BankCents += AmountCents;
    RecordTransaction(FString::Printf(TEXT("Salaire — %s"), *JobLabel), AmountCents);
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
    BroadcastStateChanged();
    // Loading notifies UI listeners but must not immediately mark the loaded slot dirty.
    bDirty = false;
    return true;
}

void URivesGameInstanceSubsystem::SaveActiveSlot()
{
    if (bDirty)
    {
        SaveSlot(ActiveSlot, TEXT("Sauvegarde automatique"));
    }
}

bool URivesGameInstanceSubsystem::IsValidSlot(const int32 SlotIndex) const
{
    return SlotIndex >= 1 && SlotIndex <= 3;
}

FString URivesGameInstanceSubsystem::MakeSlotName(const int32 SlotIndex) const
{
    return FString::Printf(TEXT("RivesSlot%d"), SlotIndex);
}

void URivesGameInstanceSubsystem::RecordTransaction(const FString& Label, const int64 AmountCents)
{
    FRivesTransaction Transaction;
    Transaction.Date = FDateTime::UtcNow();
    Transaction.Label = Label;
    Transaction.AmountCents = AmountCents;
    Transaction.BalanceAfterCents = BankCents;
    Transactions.Insert(Transaction, 0);
    if (Transactions.Num() > RivesSave::MaxTransactions)
    {
        Transactions.SetNum(RivesSave::MaxTransactions);
    }
    bDirty = true;
}

void URivesGameInstanceSubsystem::BroadcastStateChanged()
{
    bDirty = true;
    OnStateChanged.Broadcast();
}

bool URivesGameInstanceSubsystem::ApplySaveData(const URivesSaveGame* SaveData)
{
    if (!SaveData || SaveData->SaveVersion != RivesSave::CurrentVersion || SaveData->CashCents < 0 || SaveData->BankCents < 0)
    {
        return false;
    }

    bCharacterCreated = SaveData->bCharacterCreated;
    Character = SaveData->Character;
    Needs = SaveData->Needs;
    CashCents = SaveData->CashCents;
    BankCents = SaveData->BankCents;
    AccountNumber = SaveData->AccountNumber;
    Transactions = SaveData->Transactions;
    CurrentJobId = SaveData->CurrentJobId;
    CareerExperience = SaveData->CareerExperience;

    // Clamp persisted values defensively in case a save was edited or partially corrupted.
    Needs.Hunger = FMath::Clamp(Needs.Hunger, 0.0f, 100.0f);
    Needs.Thirst = FMath::Clamp(Needs.Thirst, 0.0f, 100.0f);
    Needs.Energy = FMath::Clamp(Needs.Energy, 0.0f, 100.0f);
    Needs.Hygiene = FMath::Clamp(Needs.Hygiene, 0.0f, 100.0f);
    Needs.Health = FMath::Clamp(Needs.Health, 0.0f, 100.0f);
    return true;
}
