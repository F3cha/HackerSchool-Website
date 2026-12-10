package hackerschool.website.activity.dto;

import hackerschool.website.activity.domain.Participation;
import hackerschool.website.activity.domain.ParticipationStatus;

import java.time.LocalDateTime;

/** One of the user's workshop registrations, as it appears in their data export. */
public record RegistrationExport(
		String workshop,
		LocalDateTime workshopStart,
		ParticipationStatus status,
		LocalDateTime registeredAt,
		LocalDateTime confirmedAt) {

	public static RegistrationExport from(Participation participation) {
		return new RegistrationExport(
				participation.getActivity().getName(),
				participation.getActivity().getStartingTime(),
				participation.getStatus(),
				participation.getCreatedAt(),
				participation.getConfirmedAt());
	}
}
