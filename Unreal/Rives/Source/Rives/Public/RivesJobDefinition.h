#pragma once

#include "CoreMinimal.h"
#include "Engine/PrimaryDataAsset.h"
#include "RivesJobDefinition.generated.h"

UCLASS(BlueprintType)
class RIVES_API URivesJobDefinition : public UPrimaryDataAsset
{
    GENERATED_BODY()

public:
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Métier")
    FName JobId;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Métier")
    FText JobTitle;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Métier", meta = (MultiLine = "true"))
    FText Description;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Rémunération", meta = (ClampMin = "0"))
    int64 MonthlySalaryCents = 0;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Progression")
    TArray<FText> Grades;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Missions")
    TArray<FName> MissionIds;
};
