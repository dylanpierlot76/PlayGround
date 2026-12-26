#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputCoreTypes.h"
#include "RivesCharacter.generated.h"

class UCameraComponent;
class USpringArmComponent;

UCLASS()
class RIVES_API ARivesCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    ARivesCharacter();

    virtual void Tick(float DeltaSeconds) override;

protected:
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

private:
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Caméra", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Caméra", meta = (AllowPrivateAccess = "true"))
    TObjectPtr<UCameraComponent> FollowCamera;

    UPROPERTY(EditDefaultsOnly, Category = "Caméra", meta = (ClampMin = "100", ClampMax = "600"))
    float ThirdPersonDistance = 350.0f;

    UPROPERTY(EditDefaultsOnly, Category = "Contrôles tactiles", meta = (ClampMin = "0.01", ClampMax = "5.0"))
    float TouchLookSensitivity = 0.15f;

    UPROPERTY(EditDefaultsOnly, Category = "Contrôles tactiles", meta = (ClampMin = "20", ClampMax = "300"))
    float TouchMoveRadius = 90.0f;

    UPROPERTY(EditDefaultsOnly, Category = "Contrôles tactiles", meta = (ClampMin = "0.05", ClampMax = "1.0"))
    float TouchTapMaxDuration = 0.25f;

    UPROPERTY(EditDefaultsOnly, Category = "Contrôles tactiles", meta = (ClampMin = "1", ClampMax = "100"))
    float TouchTapMaxDistance = 20.0f;

    bool bFirstPerson = false;

    int32 MoveTouchIndex = INDEX_NONE;
    FVector2D MoveTouchStart = FVector2D::ZeroVector;
    FVector2D MoveTouchCurrent = FVector2D::ZeroVector;

    int32 LookTouchIndex = INDEX_NONE;
    FVector2D LookTouchLast = FVector2D::ZeroVector;
    FVector2D LookTouchStart = FVector2D::ZeroVector;
    float LookTouchStartTime = 0.0f;
    bool bLookTouchMoved = false;

    void MoveForward(float Value);
    void MoveRight(float Value);
    void ToggleCameraView();

    void OnTouchPressed(ETouchIndex::Type FingerIndex, FVector Location);
    void OnTouchMoved(ETouchIndex::Type FingerIndex, FVector Location);
    void OnTouchReleased(ETouchIndex::Type FingerIndex, FVector Location);
    void UpdateTouchMovement();
};
