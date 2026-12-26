#include "RivesCharacter.h"

#include "Camera/CameraComponent.h"
#include "Components/InputComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"

ARivesCharacter::ARivesCharacter()
{
    PrimaryActorTick.bCanEverTick = true;
    bUseControllerRotationYaw = false;

    GetCharacterMovement()->bOrientRotationToMovement = true;
    GetCharacterMovement()->RotationRate = FRotator(0.0f, 540.0f, 0.0f);
    GetCharacterMovement()->MaxWalkSpeed = 420.0f;

    CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
    CameraBoom->SetupAttachment(RootComponent);
    CameraBoom->TargetArmLength = ThirdPersonDistance;
    CameraBoom->bUsePawnControlRotation = true;
    CameraBoom->bEnableCameraLag = true;
    CameraBoom->CameraLagSpeed = 12.0f;
    CameraBoom->SocketOffset = FVector(0.0f, 45.0f, 65.0f);

    FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
    FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
    FollowCamera->bUsePawnControlRotation = false;
}

void ARivesCharacter::Tick(const float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    UpdateTouchMovement();
}

void ARivesCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
    Super::SetupPlayerInputComponent(PlayerInputComponent);
    if (!PlayerInputComponent)
    {
        return;
    }

    PlayerInputComponent->BindAxis(TEXT("MoveForward"), this, &ARivesCharacter::MoveForward);
    PlayerInputComponent->BindAxis(TEXT("MoveRight"), this, &ARivesCharacter::MoveRight);
    PlayerInputComponent->BindAxis(TEXT("Turn"), this, &APawn::AddControllerYawInput);
    PlayerInputComponent->BindAxis(TEXT("LookUp"), this, &APawn::AddControllerPitchInput);
    PlayerInputComponent->BindAction(TEXT("Jump"), IE_Pressed, this, &ACharacter::Jump);
    PlayerInputComponent->BindAction(TEXT("Jump"), IE_Released, this, &ACharacter::StopJumping);
    PlayerInputComponent->BindAction(TEXT("ToggleView"), IE_Pressed, this, &ARivesCharacter::ToggleCameraView);

    PlayerInputComponent->BindTouch(IE_Pressed, this, &ARivesCharacter::OnTouchPressed);
    PlayerInputComponent->BindTouch(IE_Repeat, this, &ARivesCharacter::OnTouchMoved);
    PlayerInputComponent->BindTouch(IE_Released, this, &ARivesCharacter::OnTouchReleased);
}

void ARivesCharacter::MoveForward(const float Value)
{
    if (Controller && !FMath::IsNearlyZero(Value))
    {
        const FRotator YawRotation(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
        AddMovementInput(FRotationMatrix(YawRotation).GetUnitAxis(EAxis::X), Value);
    }
}

void ARivesCharacter::MoveRight(const float Value)
{
    if (Controller && !FMath::IsNearlyZero(Value))
    {
        const FRotator YawRotation(0.0f, Controller->GetControlRotation().Yaw, 0.0f);
        AddMovementInput(FRotationMatrix(YawRotation).GetUnitAxis(EAxis::Y), Value);
    }
}

void ARivesCharacter::ToggleCameraView()
{
    bFirstPerson = !bFirstPerson;
    CameraBoom->TargetArmLength = bFirstPerson ? 0.0f : ThirdPersonDistance;
    CameraBoom->SocketOffset = bFirstPerson ? FVector(0.0f, 0.0f, 68.0f) : FVector(0.0f, 45.0f, 65.0f);
    CameraBoom->bEnableCameraLag = !bFirstPerson;

    // In first person the body must not block the view and movement should follow the camera.
    if (USkeletalMeshComponent* CharacterMesh = GetMesh())
    {
        CharacterMesh->SetOwnerNoSee(bFirstPerson);
    }
    bUseControllerRotationYaw = bFirstPerson;
    GetCharacterMovement()->bOrientRotationToMovement = !bFirstPerson;
}

void ARivesCharacter::OnTouchPressed(const ETouchIndex::Type FingerIndex, const FVector Location)
{
    const FVector2D ScreenPosition(Location.X, Location.Y);
    int32 ViewportX = 0;
    int32 ViewportY = 0;
    if (const APlayerController* PlayerController = Cast<APlayerController>(GetController()))
    {
        PlayerController->GetViewportSize(ViewportX, ViewportY);
    }
    const bool bLeftHalf = ScreenPosition.X < static_cast<float>(ViewportX) * 0.5f;

    if (bLeftHalf)
    {
        if (MoveTouchIndex == INDEX_NONE)
        {
            MoveTouchIndex = FingerIndex;
            MoveTouchStart = ScreenPosition;
            MoveTouchCurrent = ScreenPosition;
        }
    }
    else if (LookTouchIndex == INDEX_NONE)
    {
        LookTouchIndex = FingerIndex;
        LookTouchLast = ScreenPosition;
        LookTouchStart = ScreenPosition;
        LookTouchStartTime = GetWorld() ? GetWorld()->GetTimeSeconds() : 0.0f;
        bLookTouchMoved = false;
    }
}

void ARivesCharacter::OnTouchMoved(const ETouchIndex::Type FingerIndex, const FVector Location)
{
    const FVector2D ScreenPosition(Location.X, Location.Y);

    if (FingerIndex == MoveTouchIndex)
    {
        MoveTouchCurrent = ScreenPosition;
        return;
    }

    if (FingerIndex == LookTouchIndex)
    {
        const FVector2D Delta = ScreenPosition - LookTouchLast;
        LookTouchLast = ScreenPosition;

        if (!Delta.IsNearlyZero())
        {
            AddControllerYawInput(Delta.X * TouchLookSensitivity);
            AddControllerPitchInput(-Delta.Y * TouchLookSensitivity);
        }

        if (FVector2D::DistSquared(ScreenPosition, LookTouchStart) > FMath::Square(TouchTapMaxDistance))
        {
            bLookTouchMoved = true;
        }
    }
}

void ARivesCharacter::OnTouchReleased(const ETouchIndex::Type FingerIndex, const FVector Location)
{
    if (FingerIndex == MoveTouchIndex)
    {
        MoveTouchIndex = INDEX_NONE;
        MoveTouchStart = FVector2D::ZeroVector;
        MoveTouchCurrent = FVector2D::ZeroVector;
        return;
    }

    if (FingerIndex == LookTouchIndex)
    {
        const float CurrentTime = GetWorld() ? GetWorld()->GetTimeSeconds() : 0.0f;
        const bool bWasTap = !bLookTouchMoved && (CurrentTime - LookTouchStartTime) <= TouchTapMaxDuration;
        LookTouchIndex = INDEX_NONE;
        bLookTouchMoved = false;

        if (bWasTap)
        {
            Jump();
        }
    }
}

void ARivesCharacter::UpdateTouchMovement()
{
    if (MoveTouchIndex == INDEX_NONE)
    {
        return;
    }

    FVector2D Offset = MoveTouchCurrent - MoveTouchStart;
    const float Radius = FMath::Max(TouchMoveRadius, 1.0f);
    if (Offset.SizeSquared() > FMath::Square(Radius))
    {
        Offset = Offset.GetSafeNormal() * Radius;
    }

    const FVector2D Normalized = Offset / Radius;
    MoveForward(Normalized.Y);
    MoveRight(Normalized.X);
}
