package hackerschool.website.auth.dto;

import jakarta.validation.constraints.NotBlank;

/** The current password, so a stolen or forgotten-open session can't delete the account. */
public record DeleteAccountRequest(@NotBlank String password) {
}
