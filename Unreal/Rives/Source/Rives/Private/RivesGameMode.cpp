#include "RivesGameMode.h"

#include "RivesCharacter.h"

ARivesGameMode::ARivesGameMode()
{
    DefaultPawnClass = ARivesCharacter::StaticClass();
}
