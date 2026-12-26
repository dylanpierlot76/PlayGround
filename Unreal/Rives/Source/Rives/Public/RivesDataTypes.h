#pragma once

#include "CoreMinimal.h"
#include "RivesDataTypes.generated.h"

UENUM(BlueprintType)
enum class ERivesSex : uint8
{
    NonRenseigne UMETA(DisplayName = "Non renseigné"),
    Femme UMETA(DisplayName = "Femme"),
    Homme UMETA(DisplayName = "Homme"),
    Autre UMETA(DisplayName = "Autre")
};

UENUM(BlueprintType)
enum class ERivesNeedType : uint8
{
    Faim UMETA(DisplayName = "Faim"),
    Soif UMETA(DisplayName = "Soif"),
    Energie UMETA(DisplayName = "Énergie"),
    Hygiene UMETA(DisplayName = "Hygiène"),
    Sante UMETA(DisplayName = "Santé")
};

USTRUCT(BlueprintType)
struct FRivesCharacterProfile
{
    GENERATED_BODY()

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Identité")
    FString FirstName = TEXT("Jules");

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Identité")
    FString LastName = TEXT("Leroy");

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Identité", meta = (ClampMin = "18", ClampMax = "100"))
    int32 Age = 24;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Identité")
    ERivesSex Sex = ERivesSex::NonRenseigne;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Identité")
    FString IdentityNumber;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Progression")
    int32 Reputation = 0;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Progression")
    TArray<FString> CriminalRecord;
};

USTRUCT(BlueprintType)
struct FRivesNeeds
{
    GENERATED_BODY()

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Besoins", meta = (ClampMin = "0", ClampMax = "100"))
    float Hunger = 85.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Besoins", meta = (ClampMin = "0", ClampMax = "100"))
    float Thirst = 85.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Besoins", meta = (ClampMin = "0", ClampMax = "100"))
    float Energy = 90.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Besoins", meta = (ClampMin = "0", ClampMax = "100"))
    float Hygiene = 80.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, SaveGame, Category = "Besoins", meta = (ClampMin = "0", ClampMax = "100"))
    float Health = 100.0f;
};

USTRUCT(BlueprintType)
struct FRivesTransaction
{
    GENERATED_BODY()

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    FDateTime Date;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    FString Label;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    int64 AmountCents = 0;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, SaveGame, Category = "Banque")
    int64 BalanceAfterCents = 0;
};
