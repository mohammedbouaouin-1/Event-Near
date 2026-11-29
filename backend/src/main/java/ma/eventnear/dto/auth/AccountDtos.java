package ma.eventnear.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AccountDtos {

    private AccountDtos() {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Le prénom est obligatoire")
            @Size(max = 100)
            String firstName,

            @NotBlank(message = "Le nom est obligatoire")
            @Size(max = 100)
            String lastName,

            @Size(max = 30)
            String phone
    ) {}

    public record ChangePasswordRequest(
            @NotBlank(message = "Le mot de passe actuel est obligatoire")
            String currentPassword,

            @NotBlank(message = "Le nouveau mot de passe est obligatoire")
            @Size(min = 8, max = 100, message = "Le mot de passe doit contenir au moins 8 caractères")
            String newPassword
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank(message = "L'email est obligatoire")
            @Email(message = "Format d'email invalide")
            String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "Le code de réinitialisation est obligatoire")
            String token,

            @NotBlank(message = "Le nouveau mot de passe est obligatoire")
            @Size(min = 8, max = 100, message = "Le mot de passe doit contenir au moins 8 caractères")
            String newPassword
    ) {}
}
