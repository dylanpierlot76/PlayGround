#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "RivesDataTypes.h"
#include "RivesSaveGame.generated.h"

UCLASS()
class RIVES_API URivesSaveGame : public USaveGame
{
    GENERATED_BODY()

public:
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Sauvegarde")
    int32 SaveVersion = 1;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Sauvegarde")
    FDateTime SavedAt;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Personnage")
    bool bCharacterCreated = false;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Personnage")
    FRivesCharacterProfile Character;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Vie quotidienne")
    FRivesNeeds Needs;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    int64 CashCents = 25000;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    int64 BankCents = 125000;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    FString AccountNumber;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    TArray<FRivesTransaction> Transactions;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Progression")
    FString CurrentJobId;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Progression")
    int32 CareerExperience = 0;
};
