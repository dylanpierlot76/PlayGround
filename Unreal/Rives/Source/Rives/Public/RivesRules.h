#pragma once

#include "CoreMinimal.h"
#include "RivesDataTypes.h"

/** Règles métier pures, partagées entre le sous-système, l'interface et les tests. */
struct FRivesRules
{
    static constexpr int32 MinAge = 18;
    static constexpr int32 MaxAge = 100;
    static constexpr int32 MinSlot = 1;
    static constexpr int32 MaxSlot = 3;
    static constexpr int32 MaxTransactions = 50;
    static constexpr int32 MaxNameLength = 32;
    static constexpr int32 MaxJobLabelLength = 64;

    static bool IsValidAge(const int32 Age)
    {
        return Age >= MinAge && Age <= MaxAge;
    }

    static bool IsValidSlot(const int32 SlotIndex)
    {
        return SlotIndex >= MinSlot && SlotIndex <= MaxSlot;
    }

    static bool IsValidSex(const ERivesSex Sex)
    {
        return static_cast<uint8>(Sex) <= static_cast<uint8>(ERivesSex::Autre);
    }

    static float SanitizeNeed(const float Value, const float Fallback)
    {
        return FMath::IsFinite(Value) ? FMath::Clamp(Value, 0.0f, 100.0f) : Fallback;
    }

    static FString MakeSlotName(const int32 SlotIndex)
    {
        return FString::Printf(TEXT("RivesSlot%d"), SlotIndex);
    }
};
