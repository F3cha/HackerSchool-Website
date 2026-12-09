package hackerschool.website.content.service;

import hackerschool.website.content.dto.PersonSummary;
import hackerschool.website.shared.exception.BadRequestException;
import hackerschool.website.user.domain.Role;
import hackerschool.website.user.dto.UserResponse;
import hackerschool.website.user.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Turns the user ids stored in content into names and photos, one query per call.
 */
@Component
@RequiredArgsConstructor
class PeopleLookup {
    private final UserService userService;

    // Deleted users are simply missing from the map
    Map<Long, PersonSummary> byIds(Collection<Long> ids) {
        return userService.getUsersByIds(ids).values().stream()
                .collect(Collectors.toMap(UserResponse::id, PersonSummary::from));
    }

    void ensureMembers(Collection<Long> ids) {
        Map<Long, UserResponse> users = userService.getUsersByIds(ids);
        for (Long id : ids) {
            UserResponse user = users.get(id);
            if (user == null || user.role() == Role.CLIENT) {
                throw new BadRequestException("User " + id + " is not a member");
            }
        }
    }
}
