#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "RivesDataTypes.h"
#include "RivesGameInstanceSubsystem.generated.h"

class URivesSaveGame;

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FRivesStateChanged);

UCLASS()
class RIVES_API URivesGameInstanceSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()

public:
    virtual void Initialize(FSubsystemCollectionBase& Collection) override;
    virtual void Deinitialize() override;

    UPROPERTY(BlueprintAssignable, Category = "Rives|Événements")
    FRivesStateChanged OnStateChanged;

    UFUNCTION(BlueprintPure, Category = "Rives|Personnage")
    FRivesCharacterProfile GetCharacterProfile() const { return Character; }

    UFUNCTION(BlueprintPure, Category = "Rives|Personnage")
    bool HasCharacter() const { return bCharacterCreated; }

    UFUNCTION(BlueprintCallable, Category = "Rives|Personnage")
    bool CreateCharacter(const FString& FirstName, const FString& LastName, int32 Age, ERivesSex Sex);

    UFUNCTION(BlueprintPure, Category = "Rives|Vie quotidienne")
    FRivesNeeds GetNeeds() const { return Needs; }

    UFUNCTION(BlueprintCallable, Category = "Rives|Vie quotidienne")
    bool SetNeed(ERivesNeedType Need, float Value);

    UFUNCTION(BlueprintPure, Category = "Rives|Banque")
    int64 GetCashCents() const { return CashCents; }

    UFUNCTION(BlueprintPure, Category = "Rives|Banque")
    int64 GetBankCents() const { return BankCents; }

    UFUNCTION(BlueprintPure, Category = "Rives|Banque")
    FString GetAccountNumber() const { return AccountNumber; }

    UFUNCTION(BlueprintPure, Category = "Rives|Banque")
    TArray<FRivesTransaction> GetTransactions() const { return Transactions; }

    UFUNCTION(BlueprintCallable, Category = "Rives|Banque", meta = (DisplayName = "Déposer l'argent liquide"))
    bool DepositCash(int64 AmountCents);

    UFUNCTION(BlueprintCallable, Category = "Rives|Banque", meta = (DisplayName = "Retirer de l'argent"))
    bool WithdrawCash(int64 AmountCents);

    UFUNCTION(BlueprintCallable, Category = "Rives|Banque", meta = (DisplayName = "Recevoir un salaire"))
    bool CreditSalary(int64 AmountCents, const FString& JobLabel);

    UFUNCTION(BlueprintCallable, Category = "Rives|Sauvegarde")
    bool SaveSlot(int32 SlotIndex, const FString& FriendlyName = TEXT("Rives"));

    UFUNCTION(BlueprintCallable, Category = "Rives|Sauvegarde")
    bool LoadSlot(int32 SlotIndex);

    UFUNCTION(BlueprintPure, Category = "Rives|Sauvegarde")
    int32 GetActiveSlot() const { return ActiveSlot; }

    UFUNCTION(BlueprintPure, Category = "Rives|Sauvegarde")
    bool DoesSlotExist(int32 SlotIndex) const;

    UFUNCTION(BlueprintCallable, Category = "Rives|Sauvegarde")
    void SaveActiveSlot();

    UFUNCTION(BlueprintPure, Category = "Rives|Progression")
    FString GetCurrentJobId() const { return CurrentJobId; }

    UFUNCTION(BlueprintPure, Category = "Rives|Progression")
    int32 GetCareerExperience() const { return CareerExperience; }

private:
    UPROPERTY()
    bool bCharacterCreated = false;

    UPROPERTY()
    FRivesCharacterProfile Character;

    UPROPERTY()
    FRivesNeeds Needs;

    UPROPERTY()
    int64 CashCents = 25000;

    UPROPERTY()
    int64 BankCents = 125000;

    UPROPERTY()
    FString AccountNumber;

    UPROPERTY()
    TArray<FRivesTransaction> Transactions;

    UPROPERTY()
    FString CurrentJobId;

    UPROPERTY()
    int32 CareerExperience = 0;

    UPROPERTY()
    int32 ActiveSlot = 1;

    bool bDirty = false;
    FDelegateHandle AutoSaveTickerHandle;

    bool HandleAutoSave(float DeltaTime);
    bool IsValidSlot(int32 SlotIndex) const;
    FString MakeSlotName(int32 SlotIndex) const;
    void EnsureDefaultIdentifiers();
    void RecordTransaction(const FString& Label, int64 AmountCents);
    void BroadcastStateChanged();
    void NotifyStateChanged();
    bool ApplySaveData(const URivesSaveGame* SaveData);
};
