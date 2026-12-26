#include "Misc/AutomationTest.h"

#include "RivesJobDefinition.h"
#include "RivesRules.h"
#include "RivesSaveGame.h"

#include <limits>

#if WITH_DEV_AUTOMATION_TESTS

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRivesRulesValidationTest, "Rives.Rules.Validation", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FRivesRulesValidationTest::RunTest(const FString& Parameters)
{
    TestTrue(TEXT("Âge 18 accepté"), FRivesRules::IsValidAge(18));
    TestTrue(TEXT("Âge 100 accepté"), FRivesRules::IsValidAge(100));
    TestFalse(TEXT("Âge 17 refusé"), FRivesRules::IsValidAge(17));
    TestFalse(TEXT("Âge 101 refusé"), FRivesRules::IsValidAge(101));

    TestTrue(TEXT("Emplacement 1 accepté"), FRivesRules::IsValidSlot(1));
    TestTrue(TEXT("Emplacement 3 accepté"), FRivesRules::IsValidSlot(3));
    TestFalse(TEXT("Emplacement 0 refusé"), FRivesRules::IsValidSlot(0));
    TestFalse(TEXT("Emplacement 4 refusé"), FRivesRules::IsValidSlot(4));

    TestTrue(TEXT("Sexe Autre accepté"), FRivesRules::IsValidSex(ERivesSex::Autre));
    TestFalse(TEXT("Sexe hors enum refusé"), FRivesRules::IsValidSex(static_cast<ERivesSex>(255)));

    TestEqual(TEXT("Nom d'emplacement 2"), FRivesRules::MakeSlotName(2), FString(TEXT("RivesSlot2")));

    TestEqual(TEXT("Valeur basse bornée"), FRivesRules::SanitizeNeed(-10.0f, 85.0f), 0.0f);
    TestEqual(TEXT("Valeur haute bornée"), FRivesRules::SanitizeNeed(150.0f, 85.0f), 100.0f);
    TestEqual(TEXT("Valeur valide conservée"), FRivesRules::SanitizeNeed(42.5f, 85.0f), 42.5f);

    const float NaN = std::numeric_limits<float>::quiet_NaN();
    const float Inf = std::numeric_limits<float>::infinity();
    TestEqual(TEXT("NaN remplacé par la valeur par défaut"), FRivesRules::SanitizeNeed(NaN, 85.0f), 85.0f);
    TestEqual(TEXT("Infini remplacé par la valeur par défaut"), FRivesRules::SanitizeNeed(Inf, 80.0f), 80.0f);
    return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRivesSaveDefaultsTest, "Rives.Save.Defaults", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FRivesSaveDefaultsTest::RunTest(const FString& Parameters)
{
    const URivesSaveGame* Save = NewObject<URivesSaveGame>();
    TestNotNull(TEXT("Objet de sauvegarde créé"), Save);
    if (!Save)
    {
        return false;
    }

    TestEqual(TEXT("Version de sauvegarde"), Save->SaveVersion, 1);
    TestEqual(TEXT("Espèces initiales en centimes"), Save->CashCents, static_cast<int64>(25000));
    TestEqual(TEXT("Solde bancaire initial en centimes"), Save->BankCents, static_cast<int64>(125000));
    TestFalse(TEXT("Aucun personnage par défaut"), Save->bCharacterCreated);
    TestEqual(TEXT("Faim initiale"), Save->Needs.Hunger, 85.0f);
    TestEqual(TEXT("Santé initiale"), Save->Needs.Health, 100.0f);
    TestTrue(TEXT("Historique vide"), Save->Transactions.IsEmpty());
    return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRivesJobDefaultsTest, "Rives.Job.Defaults", EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FRivesJobDefaultsTest::RunTest(const FString& Parameters)
{
    const URivesJobDefinition* Job = NewObject<URivesJobDefinition>();
    TestNotNull(TEXT("Data Asset de métier créé"), Job);
    if (!Job)
    {
        return false;
    }

    TestEqual(TEXT("Salaire nul par défaut"), Job->MonthlySalaryCents, static_cast<int64>(0));
    TestTrue(TEXT("Aucun grade par défaut"), Job->Grades.IsEmpty());
    TestTrue(TEXT("Aucune mission par défaut"), Job->MissionIds.IsEmpty());
    return true;
}

#endif
