#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RivesCharacter.generated.h"

class UCameraComponent;
class USpringArmComponent;

UCLASS()
class RIVES_API ARivesCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    ARivesCharacter();

protected:
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

private:
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Caméra", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Caméra", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<UCameraComponent> FollowCamera;

    UPROPERTY(EditDefaultsOnly, Category = "Caméra", meta = (ClampMin = "100", ClampMax = "600"))
    float ThirdPersonDistance = 350.0f;

    bool bFirstPerson = false;

    void MoveForward(float Value);
    void MoveRight(float Value);
    void ToggleCameraView();
};
